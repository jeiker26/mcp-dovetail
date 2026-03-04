import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import type { DovetailTag } from "../dovetailClient/types.js";
import { logger } from "../logger.js";

export const searchSchema = z.object({
  query: z.string().min(1).describe("Search query string"),
  projectId: z.string().optional().describe("Limit search to a specific project ID"),
  tags: z.array(z.string()).optional().describe("Filter results by tag IDs or tag names"),
  limit: z.number().int().min(1).max(50).optional().describe("Max results to return (1-50, default 10)"),
  cursor: z.string().optional().describe("Pagination cursor from a previous response"),
});

export type SearchInput = z.infer<typeof searchSchema>;

interface SearchResult {
  id: string;
  type: "insight" | "data" | "note";
  title?: string;
  content: string;
  projectId?: string;
  tags: string[];
  createdAt: string;
  url?: string;
}

export async function search(client: DovetailClient, input: SearchInput) {
  const start = Date.now();
  logger.info("tool:search called", { query: input.query, projectId: input.projectId });

  const limit = input.limit ?? 10;
  const pageParams = input.cursor ? { start_cursor: input.cursor, limit } : { limit };
  const projectFilter = input.projectId ? { project_id: input.projectId } : undefined;

  const [insightsRes, dataRes] = await Promise.allSettled([
    client.listInsights({ page: pageParams, filter: projectFilter }),
    client.listData({ page: pageParams, filter: projectFilter }),
  ]);

  const results: SearchResult[] = [];
  const query = input.query.toLowerCase();

  const tagNames = (tags?: DovetailTag[]) => tags?.map((t) => t.title) ?? [];

  const matchesTags = (tags?: DovetailTag[]) =>
    !input.tags?.length ||
    tags?.some((t) => input.tags!.includes(t.id) || input.tags!.includes(t.title));

  if (insightsRes.status === "fulfilled") {
    for (const insight of insightsRes.value.data) {
      if (`${insight.title ?? ""} ${insight.content ?? ""}`.toLowerCase().includes(query) && matchesTags(insight.tags)) {
        results.push({
          id: insight.id,
          type: "insight",
          title: insight.title,
          content: insight.content ?? insight.title,
          projectId: insight.project_id,
          tags: tagNames(insight.tags),
          createdAt: insight.created_at,
          url: insight.url,
        });
      }
    }
  }

  if (dataRes.status === "fulfilled") {
    for (const item of dataRes.value.data) {
      if (`${item.title ?? ""} ${item.content ?? ""}`.toLowerCase().includes(query) && matchesTags(item.tags)) {
        results.push({
          id: item.id,
          type: "data",
          title: item.title,
          content: item.content ?? item.title,
          projectId: item.project_id,
          tags: tagNames(item.tags),
          createdAt: item.created_at,
          url: item.url,
        });
      }
    }
  }

  results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  logger.info("tool:search completed", {
    toolName: "dovetail.search",
    query: input.query,
    resultCount: results.length,
    durationMs: Date.now() - start,
  });

  return {
    results: results.slice(0, limit),
    hasMore: results.length > limit,
  };
}
