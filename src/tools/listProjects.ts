import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeProject } from "../normalizers/project.js";
import { logger } from "../logger.js";

export const listProjectsSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().describe("Max items to return (1-100, default 20)"),
  cursor: z.string().optional().describe("Pagination cursor from previous response"),
  folderId: z.string().optional().describe("Filter by folder ID"),
});

export type ListProjectsInput = z.infer<typeof listProjectsSchema>;

export async function listProjects(client: DovetailClient, input: ListProjectsInput) {
  const start = Date.now();
  logger.info("tool:listProjects called", { limit: input.limit, folderId: input.folderId });

  const response = await client.listProjects({
    limit: input.limit ?? 20,
    cursor: input.cursor,
    folder_id: input.folderId,
  });

  const projects = response.data.map(normalizeProject);

  logger.info("tool:listProjects completed", {
    toolName: "dovetail.listProjects",
    resultCount: projects.length,
    durationMs: Date.now() - start,
  });

  return {
    projects,
    nextCursor: response.nextCursor,
    hasMore: response.hasMore ?? false,
    total: response.total,
  };
}
