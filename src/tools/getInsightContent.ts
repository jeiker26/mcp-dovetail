import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { logger } from "../logger.js";

export const getInsightContentSchema = z.object({
  insightId: z.string().min(1).describe("The Dovetail insight ID"),
});

export type GetInsightContentInput = z.infer<typeof getInsightContentSchema>;

export async function getInsightContent(client: DovetailClient, input: GetInsightContentInput) {
  const start = Date.now();
  logger.info("tool:getInsightContent called", { insightId: input.insightId });

  const result = await client.getInsightMarkdown(input.insightId);

  logger.info("tool:getInsightContent completed", {
    toolName: "dovetail.getInsightContent",
    insightId: input.insightId,
    durationMs: Date.now() - start,
  });

  return { content: result };
}
