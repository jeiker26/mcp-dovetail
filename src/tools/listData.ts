import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeData } from "../normalizers/data.js";
import { pageSchema, createdAtFilterSchema, titleFilterSchema, projectIdFilterSchema, sortSchema } from "./shared.js";
import { logger } from "../logger.js";

export const listDataSchema = z.object({
  page: pageSchema,
  filter: z
    .object({
      created_at: createdAtFilterSchema,
      project_id: projectIdFilterSchema,
      title: titleFilterSchema,
    })
    .optional()
    .describe("Filter parameters"),
  sort: sortSchema,
});

export type ListDataInput = z.infer<typeof listDataSchema>;

export async function listData(client: DovetailClient, input: ListDataInput) {
  const start = Date.now();
  logger.info("tool:listData called");

  const response = await client.listData({
    page: input.page,
    filter: input.filter ? {
      created_at: input.filter.created_at,
      project_id: input.filter.project_id,
      title: input.filter.title,
    } : undefined,
    sort: input.sort,
  });

  const data = response.data.map(normalizeData);

  logger.info("tool:listData completed", {
    toolName: "dovetail.listData",
    resultCount: data.length,
    durationMs: Date.now() - start,
  });

  return {
    data,
    nextCursor: response.nextCursor,
    hasMore: response.hasMore ?? false,
    total: response.total,
  };
}
