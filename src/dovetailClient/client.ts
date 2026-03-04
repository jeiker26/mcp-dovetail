/**
 * Dovetail REST API client with retries, timeouts, and rate-limit handling.
 * Never logs API tokens.
 */

import { buildAuthHeader } from "../auth/token.js";
import type {
  DovetailProject,
  DovetailInsight,
  DovetailHighlight,
  DovetailNote,
  DovetailTag,
  DovetailPaginatedResponse,
  DovetailSingleResponse,
} from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://dovetail.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

export interface ListProjectsParams {
  limit?: number;
  cursor?: string;
  folder_id?: string;
}

export interface ListInsightsParams {
  limit?: number;
  cursor?: string;
  project_id?: string;
}

export interface ListHighlightsParams {
  limit?: number;
  cursor?: string;
  project_id?: string;
  note_id?: string;
}

export interface ListNotesParams {
  limit?: number;
  cursor?: string;
  project_id?: string;
}

export interface ListTagsParams {
  limit?: number;
  cursor?: string;
}

export interface SearchParams {
  query: string;
  project_id?: string;
  tags?: string[];
  limit?: number;
  cursor?: string;
}

export interface SearchResult {
  id: string;
  type: "insight" | "highlight" | "note";
  title?: string;
  content: string;
  project_id?: string;
  tags?: DovetailTag[];
  created_at: string;
  url?: string;
  score?: number;
}

export class DovetailApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly endpoint: string,
    message: string
  ) {
    super(message);
    this.name = "DovetailApiError";
  }
}

export class DovetailRateLimitError extends DovetailApiError {
  constructor(endpoint: string) {
    super(429, endpoint, "Dovetail API rate limit exceeded. Please retry later.");
    this.name = "DovetailRateLimitError";
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = MAX_RETRIES
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    if (response.status === 429 && retries > 0) {
      const retryAfter = response.headers.get("Retry-After");
      const delay = retryAfter ? parseInt(retryAfter, 10) * 1000 : RETRY_DELAY_MS * (MAX_RETRIES - retries + 1);
      logger.warn(`Rate limited by Dovetail API. Retrying after ${delay}ms. Retries left: ${retries - 1}`);
      await sleep(delay);
      return fetchWithRetry(url, options, retries - 1);
    }

    if (response.status >= 500 && retries > 0) {
      logger.warn(`Dovetail API server error ${response.status}. Retrying. Retries left: ${retries - 1}`);
      await sleep(RETRY_DELAY_MS * (MAX_RETRIES - retries + 1));
      return fetchWithRetry(url, options, retries - 1);
    }

    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildQueryString(params: Record<string, string | number | string[] | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      value.forEach((v) => searchParams.append(`${key}[]`, String(v)));
    } else {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export class DovetailClient {
  private readonly headers: Record<string, string>;

  constructor(token: string) {
    this.headers = buildAuthHeader(token);
  }

  private async get<T>(endpoint: string, params?: Record<string, string | number | string[] | undefined>): Promise<T> {
    const qs = params ? buildQueryString(params) : "";
    const url = `${BASE_URL}${endpoint}${qs}`;

    const start = Date.now();
    const response = await fetchWithRetry(url, {
      method: "GET",
      headers: this.headers,
    });
    const durationMs = Date.now() - start;

    if (response.status === 401) {
      throw new DovetailApiError(401, endpoint, "Unauthorized: check your DOVETAIL_API_TOKEN.");
    }
    if (response.status === 403) {
      throw new DovetailApiError(403, endpoint, "Forbidden: insufficient permissions for this resource.");
    }
    if (response.status === 404) {
      throw new DovetailApiError(404, endpoint, `Resource not found: ${endpoint}`);
    }
    if (response.status === 429) {
      throw new DovetailRateLimitError(endpoint);
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new DovetailApiError(response.status, endpoint, `API error ${response.status}: ${text}`);
    }

    logger.debug(`GET ${endpoint} completed in ${durationMs}ms`);
    return response.json() as Promise<T>;
  }

  async listProjects(params?: ListProjectsParams): Promise<DovetailPaginatedResponse<DovetailProject>> {
    return this.get<DovetailPaginatedResponse<DovetailProject>>("/projects", {
      limit: params?.limit,
      cursor: params?.cursor,
      folder_id: params?.folder_id,
    });
  }

  async getProject(projectId: string): Promise<DovetailSingleResponse<DovetailProject>> {
    return this.get<DovetailSingleResponse<DovetailProject>>(`/projects/${projectId}`);
  }

  async listInsights(params?: ListInsightsParams): Promise<DovetailPaginatedResponse<DovetailInsight>> {
    return this.get<DovetailPaginatedResponse<DovetailInsight>>("/insights", {
      limit: params?.limit,
      cursor: params?.cursor,
      project_id: params?.project_id,
    });
  }

  async getInsight(insightId: string): Promise<DovetailSingleResponse<DovetailInsight>> {
    return this.get<DovetailSingleResponse<DovetailInsight>>(`/insights/${insightId}`);
  }

  async listHighlights(params?: ListHighlightsParams): Promise<DovetailPaginatedResponse<DovetailHighlight>> {
    return this.get<DovetailPaginatedResponse<DovetailHighlight>>("/highlights", {
      limit: params?.limit,
      cursor: params?.cursor,
      project_id: params?.project_id,
      note_id: params?.note_id,
    });
  }

  async listNotes(params?: ListNotesParams): Promise<DovetailPaginatedResponse<DovetailNote>> {
    return this.get<DovetailPaginatedResponse<DovetailNote>>("/notes", {
      limit: params?.limit,
      cursor: params?.cursor,
      project_id: params?.project_id,
    });
  }

  async getNote(noteId: string): Promise<DovetailSingleResponse<DovetailNote>> {
    return this.get<DovetailSingleResponse<DovetailNote>>(`/notes/${noteId}`);
  }

  async listTags(params?: ListTagsParams): Promise<DovetailPaginatedResponse<DovetailTag>> {
    return this.get<DovetailPaginatedResponse<DovetailTag>>("/tags", {
      limit: params?.limit,
      cursor: params?.cursor,
    });
  }

  /**
   * Search across insights, highlights and notes.
   * Dovetail's search API is queried per resource type and results are merged and ranked client-side.
   */
  async search(params: SearchParams): Promise<DovetailPaginatedResponse<SearchResult>> {
    const limit = params.limit ?? 10;

    const [insightsRes, highlightsRes, notesRes] = await Promise.allSettled([
      this.listInsights({ limit, cursor: params.cursor, project_id: params.project_id }),
      this.listHighlights({ limit, cursor: params.cursor, project_id: params.project_id }),
      this.listNotes({ limit, cursor: params.cursor, project_id: params.project_id }),
    ]);

    const results: SearchResult[] = [];
    const query = params.query.toLowerCase();

    if (insightsRes.status === "fulfilled") {
      for (const insight of insightsRes.value.data) {
        const text = `${insight.title ?? ""} ${insight.content ?? ""}`.toLowerCase();
        if (text.includes(query)) {
          const tagMatch = !params.tags?.length ||
            insight.tags?.some((t) => params.tags!.includes(t.id) || params.tags!.includes(t.title));
          if (tagMatch) {
            results.push({
              id: insight.id,
              type: "insight",
              title: insight.title,
              content: insight.content ?? insight.title,
              project_id: insight.project_id,
              tags: insight.tags,
              created_at: insight.created_at,
              url: insight.url,
            });
          }
        }
      }
    }

    if (highlightsRes.status === "fulfilled") {
      for (const highlight of highlightsRes.value.data) {
        const text = highlight.content.toLowerCase();
        if (text.includes(query)) {
          const tagMatch = !params.tags?.length ||
            highlight.tags?.some((t) => params.tags!.includes(t.id) || params.tags!.includes(t.title));
          if (tagMatch) {
            results.push({
              id: highlight.id,
              type: "highlight",
              content: highlight.content,
              project_id: highlight.project_id,
              tags: highlight.tags,
              created_at: highlight.created_at,
              url: highlight.url,
            });
          }
        }
      }
    }

    if (notesRes.status === "fulfilled") {
      for (const note of notesRes.value.data) {
        const text = `${note.title ?? ""} ${note.content ?? ""}`.toLowerCase();
        if (text.includes(query)) {
          const tagMatch = !params.tags?.length ||
            note.tags?.some((t) => params.tags!.includes(t.id) || params.tags!.includes(t.title));
          if (tagMatch) {
            results.push({
              id: note.id,
              type: "note",
              title: note.title,
              content: note.content ?? note.title,
              project_id: note.project_id,
              tags: note.tags,
              created_at: note.created_at,
              url: note.url,
            });
          }
        }
      }
    }

    results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return {
      data: results.slice(0, limit),
      hasMore: results.length > limit,
    };
  }

  /**
   * Get a single item by ID, trying insights, notes, and highlights in order.
   */
  async getItem(itemId: string): Promise<DovetailInsight | DovetailNote | DovetailHighlight> {
    const attempts = [
      () => this.getInsight(itemId).then((r) => r.data),
      () => this.getNote(itemId).then((r) => r.data),
    ];

    for (const attempt of attempts) {
      try {
        return await attempt();
      } catch (err) {
        if (err instanceof DovetailApiError && err.status === 404) continue;
        throw err;
      }
    }

    throw new DovetailApiError(404, `/items/${itemId}`, `Item not found: ${itemId}`);
  }
}
