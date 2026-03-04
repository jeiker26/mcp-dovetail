import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { logger } from "../logger.js";

export const getDataContentSchema = z.object({
  dataId: z.string().min(1).describe("The Dovetail data item ID (note or transcript)"),
});

export type GetDataContentInput = z.infer<typeof getDataContentSchema>;

export async function getDataContent(client: DovetailClient, input: GetDataContentInput) {
  const start = Date.now();
  logger.info("tool:getDataContent called", { dataId: input.dataId });

  const result = await client.getDataMarkdown(input.dataId);

  logger.info("tool:getDataContent completed", {
    toolName: "dovetail.getDataContent",
    dataId: input.dataId,
    durationMs: Date.now() - start,
  });

  return { content: result };
}
