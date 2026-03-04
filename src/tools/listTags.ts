import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeTag } from "../normalizers/tag.js";
import { logger } from "../logger.js";

export const listTagsSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().describe("Max items to return (1-100, default 50)"),
  cursor: z.string().optional().describe("Pagination cursor from previous response"),
});

export type ListTagsInput = z.infer<typeof listTagsSchema>;

export async function listTags(client: DovetailClient, input: ListTagsInput) {
  const start = Date.now();
  logger.info("tool:listTags called");

  const response = await client.listTags({
    limit: input.limit ?? 50,
    cursor: input.cursor,
  });

  const tags = response.data.map(normalizeTag);

  logger.info("tool:listTags completed", {
    toolName: "dovetail.listTags",
    resultCount: tags.length,
    durationMs: Date.now() - start,
  });

  return {
    tags,
    nextCursor: response.nextCursor,
    hasMore: response.hasMore ?? false,
  };
}
