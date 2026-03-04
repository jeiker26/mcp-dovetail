import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeInsight } from "../normalizers/insight.js";
import { pageSchema, createdAtFilterSchema, titleFilterSchema, projectIdFilterSchema, sortSchema } from "./shared.js";
import { logger } from "../logger.js";

export const listPersonalInsightsSchema = z.object({
  userId: z.string().min(1).describe("The Dovetail user ID to scope the insights to"),
  page: pageSchema,
  filter: z
    .object({
      created_at: createdAtFilterSchema,
      project_id: projectIdFilterSchema,
      published: z.boolean().optional().describe("Filter by published status"),
      title: titleFilterSchema,
    })
    .optional()
    .describe("Filter parameters"),
  sort: sortSchema,
});

export type ListPersonalInsightsInput = z.infer<typeof listPersonalInsightsSchema>;

export async function listPersonalInsights(client: DovetailClient, input: ListPersonalInsightsInput) {
  const start = Date.now();
  logger.info("tool:listPersonalInsights called", { userId: input.userId });

  const response = await client.listPersonalInsights(input.userId, {
    page: input.page,
    filter: input.filter ? {
      created_at: input.filter.created_at,
      project_id: input.filter.project_id,
      published: input.filter.published,
      title: input.filter.title,
    } : undefined,
    sort: input.sort,
  });

  const insights = response.data.map(normalizeInsight);

  logger.info("tool:listPersonalInsights completed", {
    toolName: "dovetail.listPersonalInsights",
    userId: input.userId,
    resultCount: insights.length,
    durationMs: Date.now() - start,
  });

  return {
    insights,
    nextCursor: response.nextCursor,
    hasMore: response.hasMore ?? false,
    total: response.total,
  };
}
