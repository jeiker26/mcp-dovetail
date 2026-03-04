import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeHighlight } from "../normalizers/highlight.js";
import { pageSchema } from "./shared.js";
import { logger } from "../logger.js";

export const getHighlightsSchema = z.object({
  projectId: z.string().optional().describe("Filter highlights by project ID"),
  noteId: z.string().optional().describe("Filter highlights by note ID"),
  page: pageSchema,
});

export type GetHighlightsInput = z.infer<typeof getHighlightsSchema>;

export async function getHighlights(client: DovetailClient, input: GetHighlightsInput) {
  const start = Date.now();
  logger.info("tool:getHighlights called", { projectId: input.projectId, noteId: input.noteId });

  const response = await client.listHighlights({
    page: input.page,
    project_id: input.projectId,
    note_id: input.noteId,
  });

  const highlights = response.data.map(normalizeHighlight);

  logger.info("tool:getHighlights completed", {
    toolName: "dovetail.getHighlights",
    resultCount: highlights.length,
    durationMs: Date.now() - start,
  });

  return {
    highlights,
    nextCursor: response.nextCursor,
    hasMore: response.hasMore ?? false,
  };
}
