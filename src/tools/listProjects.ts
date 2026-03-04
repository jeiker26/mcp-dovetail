import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeProject } from "../normalizers/project.js";
import { pageSchema, titleFilterSchema, sortSchema } from "./shared.js";
import { logger } from "../logger.js";

export const listProjectsSchema = z.object({
  page: pageSchema,
  filter: z
    .object({
      title: titleFilterSchema,
    })
    .optional()
    .describe("Filter parameters"),
  sort: sortSchema,
});

export type ListProjectsInput = z.infer<typeof listProjectsSchema>;

export async function listProjects(client: DovetailClient, input: ListProjectsInput) {
  const start = Date.now();
  logger.info("tool:listProjects called");

  const response = await client.listProjects({
    page: input.page,
    filter: input.filter,
    sort: input.sort,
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
