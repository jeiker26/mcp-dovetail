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
  DovetailData,
  DovetailTag,
  DovetailPaginatedResponse,
  DovetailSingleResponse,
  DovetailMarkdownExport,
} from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://dovetail.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1_000;
const SOURCE_TAG = "dovetail-mcp-v1";

// ── Query string builder (bracket notation) ───────────────────────────────────

type QueryParams = Record<string, unknown>;

function appendBracketParams(params: URLSearchParams, prefix: string, value: unknown): void {
  if (value === undefined || value === null) return;

  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      if (v !== undefined && v !== null && String(v).length > 0) {
        params.append(`${prefix}[${i}]`, String(v));
      }
    });
    return;
  }

  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      appendBracketParams(params, `${prefix}[${k}]`, v);
    }
    return;
  }

  const str = String(value);
  if (str.length > 0) params.append(prefix, str);
}

function buildQueryString(params: QueryParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set("source", SOURCE_TAG);

  for (const [key, value] of Object.entries(params)) {
    appendBracketParams(searchParams, key, value);
  }

  return `?${searchParams.toString()}`;
}

// ── Error types ───────────────────────────────────────────────────────────────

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

// ── HTTP layer ────────────────────────────────────────────────────────────────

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
    const response = await fetch(url, { ...options, signal: controller.signal });

    if (response.status === 429 && retries > 0) {
      const retryAfter = response.headers.get("Retry-After");
      const delay = retryAfter ? parseInt(retryAfter, 10) * 1000 : RETRY_DELAY_MS * 2 ** (MAX_RETRIES - retries);
      logger.warn(`Rate limited. Retrying after ${delay}ms. Retries left: ${retries - 1}`);
      await sleep(delay);
      return fetchWithRetry(url, options, retries - 1);
    }

    if (response.status >= 500 && retries > 0) {
      logger.warn(`Server error ${response.status}. Retrying. Retries left: ${retries - 1}`);
      await sleep(RETRY_DELAY_MS * 2 ** (MAX_RETRIES - retries));
      return fetchWithRetry(url, options, retries - 1);
    }

    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ── Param types ───────────────────────────────────────────────────────────────

export interface PageParams {
  start_cursor?: string;
  limit?: number;
}

export interface CreatedAtFilter {
  gt?: string;
  gte?: string;
  lt?: string;
  lte?: string;
}

export interface TitleFilter {
  contains?: string;
  equal_to?: string;
}

export interface InsightFilterParams {
  created_at?: CreatedAtFilter;
  project_id?: string | string[];
  published?: boolean;
  title?: TitleFilter;
}

export interface DataFilterParams {
  created_at?: CreatedAtFilter;
  project_id?: string | string[];
  title?: TitleFilter;
}

export interface ProjectFilterParams {
  title?: TitleFilter;
}

export type SortParam = string | string[];

export interface ListInsightsParams {
  page?: PageParams;
  filter?: InsightFilterParams;
  sort?: SortParam;
}

export interface ListDataParams {
  page?: PageParams;
  filter?: DataFilterParams;
  sort?: SortParam;
}

export interface ListProjectsParams {
  page?: PageParams;
  filter?: ProjectFilterParams;
  sort?: SortParam;
}

export interface ListHighlightsParams {
  page?: PageParams;
  project_id?: string;
  note_id?: string;
}

export interface ListTagsParams {
  page?: PageParams;
}

// ── Client ────────────────────────────────────────────────────────────────────

export class DovetailClient {
  private readonly headers: Record<string, string>;

  constructor(token: string) {
    this.headers = buildAuthHeader(token);
  }

  private async get<T>(endpoint: string, params?: QueryParams): Promise<T> {
    const qs = buildQueryString(params ?? {});
    const url = `${BASE_URL}${endpoint}${qs}`;
    const start = Date.now();

    const response = await fetchWithRetry(url, { method: "GET", headers: this.headers });
    const durationMs = Date.now() - start;

    if (response.status === 401) throw new DovetailApiError(401, endpoint, "Unauthorized: check your DOVETAIL_API_TOKEN.");
    if (response.status === 403) throw new DovetailApiError(403, endpoint, "Forbidden: insufficient permissions.");
    if (response.status === 404) throw new DovetailApiError(404, endpoint, `Resource not found: ${endpoint}`);
    if (response.status === 429) throw new DovetailRateLimitError(endpoint);

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new DovetailApiError(response.status, endpoint, `API error ${response.status}: ${text}`);
    }

    logger.debug(`GET ${endpoint} completed in ${durationMs}ms`);
    return response.json() as Promise<T>;
  }

  // ── Projects ────────────────────────────────────────────────────────────────

  async listProjects(params?: ListProjectsParams): Promise<DovetailPaginatedResponse<DovetailProject>> {
    return this.get<DovetailPaginatedResponse<DovetailProject>>("/projects", {
      page: params?.page,
      filter: params?.filter,
      sort: params?.sort,
    });
  }

  async getProject(projectId: string): Promise<DovetailSingleResponse<DovetailProject>> {
    return this.get<DovetailSingleResponse<DovetailProject>>(`/projects/${projectId}`);
  }

  // ── Insights ────────────────────────────────────────────────────────────────

  async listInsights(params?: ListInsightsParams): Promise<DovetailPaginatedResponse<DovetailInsight>> {
    return this.get<DovetailPaginatedResponse<DovetailInsight>>("/insights", {
      page: params?.page,
      filter: params?.filter,
      sort: params?.sort,
    });
  }

  async listPersonalInsights(userId: string, params?: ListInsightsParams): Promise<DovetailPaginatedResponse<DovetailInsight>> {
    return this.get<DovetailPaginatedResponse<DovetailInsight>>(`/insights/user/${userId}`, {
      page: params?.page,
      filter: params?.filter,
      sort: params?.sort,
    });
  }

  async getInsight(insightId: string): Promise<DovetailSingleResponse<DovetailInsight>> {
    return this.get<DovetailSingleResponse<DovetailInsight>>(`/insights/${insightId}`);
  }

  async getInsightMarkdown(insightId: string): Promise<DovetailMarkdownExport> {
    return this.get<DovetailMarkdownExport>(`/insights/${insightId}/export/markdown`);
  }

  // ── Data (notes/transcripts) ────────────────────────────────────────────────

  async listData(params?: ListDataParams): Promise<DovetailPaginatedResponse<DovetailData>> {
    return this.get<DovetailPaginatedResponse<DovetailData>>("/data", {
      page: params?.page,
      filter: params?.filter,
      sort: params?.sort,
    });
  }

  async getData(dataId: string): Promise<DovetailSingleResponse<DovetailData>> {
    return this.get<DovetailSingleResponse<DovetailData>>(`/data/${dataId}`);
  }

  async getDataMarkdown(dataId: string): Promise<DovetailMarkdownExport> {
    return this.get<DovetailMarkdownExport>(`/data/${dataId}/export/markdown`);
  }

  // ── Highlights ──────────────────────────────────────────────────────────────

  async listHighlights(params?: ListHighlightsParams): Promise<DovetailPaginatedResponse<DovetailHighlight>> {
    return this.get<DovetailPaginatedResponse<DovetailHighlight>>("/highlights", {
      page: params?.page,
      ...(params?.project_id ? { "filter[project_id]": params.project_id } : {}),
      ...(params?.note_id ? { "filter[note_id]": params.note_id } : {}),
    });
  }

  // ── Notes ───────────────────────────────────────────────────────────────────

  async listNotes(params?: { page?: PageParams; project_id?: string }): Promise<DovetailPaginatedResponse<DovetailNote>> {
    return this.get<DovetailPaginatedResponse<DovetailNote>>("/notes", {
      page: params?.page,
      ...(params?.project_id ? { "filter[project_id]": params.project_id } : {}),
    });
  }

  async getNote(noteId: string): Promise<DovetailSingleResponse<DovetailNote>> {
    return this.get<DovetailSingleResponse<DovetailNote>>(`/notes/${noteId}`);
  }

  // ── Tags ────────────────────────────────────────────────────────────────────

  async listTags(params?: ListTagsParams): Promise<DovetailPaginatedResponse<DovetailTag>> {
    return this.get<DovetailPaginatedResponse<DovetailTag>>("/tags", {
      page: params?.page,
    });
  }

  // ── Item resolver ───────────────────────────────────────────────────────────

  async getItem(itemId: string): Promise<DovetailInsight | DovetailData | DovetailNote> {
    for (const attempt of [
      () => this.getInsight(itemId).then((r) => r.data),
      () => this.getData(itemId).then((r) => r.data),
      () => this.getNote(itemId).then((r) => r.data),
    ]) {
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
