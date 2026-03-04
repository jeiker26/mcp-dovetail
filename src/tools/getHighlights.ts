import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeHighlight } from "../normalizers/highlight.js";
import { logger } from "../logger.js";

export const getHighlightsSchema = z.object({
  projectId: z.string().optional().describe("Filter highlights by project ID"),
  noteId: z.string().optional().describe("Filter highlights by note ID"),
  limit: z.number().int().min(1).max(100).optional().describe("Max items to return (1-100, default 20)"),
  cursor: z.string().optional().describe("Pagination cursor from previous response"),
});

export type GetHighlightsInput = z.infer<typeof getHighlightsSchema>;

export async function getHighlights(client: DovetailClient, input: GetHighlightsInput) {
  const start = Date.now();
  logger.info("tool:getHighlights called", { projectId: input.projectId, noteId: input.noteId });

  const response = await client.listHighlights({
    limit: input.limit ?? 20,
    cursor: input.cursor,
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
