import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { logger } from "../logger.js";

export const searchSchema = z.object({
  query: z.string().min(1).describe("Search query string"),
  projectId: z.string().optional().describe("Limit search to a specific project ID"),
  tags: z.array(z.string()).optional().describe("Filter results by tag IDs or tag names"),
  limit: z.number().int().min(1).max(50).optional().describe("Max results to return (1-50, default 10)"),
  cursor: z.string().optional().describe("Pagination cursor from previous response"),
});

export type SearchInput = z.infer<typeof searchSchema>;

export async function search(client: DovetailClient, input: SearchInput) {
  const start = Date.now();
  logger.info("tool:search called", { query: input.query, projectId: input.projectId });

  const response = await client.search({
    query: input.query,
    project_id: input.projectId,
    tags: input.tags,
    limit: input.limit ?? 10,
    cursor: input.cursor,
  });

  logger.info("tool:search completed", {
    toolName: "dovetail.search",
    query: input.query,
    resultCount: response.data.length,
    durationMs: Date.now() - start,
  });

  return {
    results: response.data,
    hasMore: response.hasMore ?? false,
    nextCursor: response.nextCursor,
  };
}
