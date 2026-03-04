import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeData } from "../normalizers/data.js";
import { logger } from "../logger.js";

export const getDataSchema = z.object({
  dataId: z.string().min(1).describe("The Dovetail data item ID (note or transcript)"),
});

export type GetDataInput = z.infer<typeof getDataSchema>;

export async function getData(client: DovetailClient, input: GetDataInput) {
  const start = Date.now();
  logger.info("tool:getData called", { dataId: input.dataId });

  const response = await client.getData(input.dataId);
  const data = normalizeData(response.data);

  logger.info("tool:getData completed", {
    toolName: "dovetail.getData",
    dataId: input.dataId,
    durationMs: Date.now() - start,
  });

  return { data };
}
