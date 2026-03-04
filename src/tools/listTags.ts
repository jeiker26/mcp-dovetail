import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeTag } from "../normalizers/tag.js";
import { pageSchema } from "./shared.js";
import { logger } from "../logger.js";

export const listTagsSchema = z.object({
  page: pageSchema,
});

export type ListTagsInput = z.infer<typeof listTagsSchema>;

export async function listTags(client: DovetailClient, input: ListTagsInput) {
  const start = Date.now();
  logger.info("tool:listTags called");

  const response = await client.listTags({ page: input.page });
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
