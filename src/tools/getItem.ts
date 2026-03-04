import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { logger } from "../logger.js";

export const getItemSchema = z.object({
  itemId: z.string().min(1).describe("The Dovetail item ID (insight, note, or highlight)"),
});

export type GetItemInput = z.infer<typeof getItemSchema>;

export async function getItem(client: DovetailClient, input: GetItemInput) {
  const start = Date.now();
  logger.info("tool:getItem called", { itemId: input.itemId });

  const item = await client.getItem(input.itemId);

  logger.info("tool:getItem completed", {
    toolName: "dovetail.getItem",
    itemId: input.itemId,
    durationMs: Date.now() - start,
  });

  return { item };
}
