import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeProject } from "../normalizers/project.js";
import { normalizeInsight } from "../normalizers/insight.js";
import { logger } from "../logger.js";

export const getProjectSchema = z.object({
  projectId: z.string().min(1).describe("The Dovetail project ID"),
  includeInsights: z.boolean().optional().describe("Also fetch the project's insights (default false)"),
});

export type GetProjectInput = z.infer<typeof getProjectSchema>;

export async function getProject(client: DovetailClient, input: GetProjectInput) {
  const start = Date.now();
  logger.info("tool:getProject called", { projectId: input.projectId });

  const projectRes = await client.getProject(input.projectId);
  const project = normalizeProject(projectRes.data);

  let insights;
  if (input.includeInsights) {
    const insightsRes = await client.listInsights({ page: { limit: 50 }, filter: { project_id: input.projectId } });
    insights = insightsRes.data.map(normalizeInsight);
  }

  logger.info("tool:getProject completed", {
    toolName: "dovetail.getProject",
    projectId: input.projectId,
    durationMs: Date.now() - start,
  });

  return { project, insights };
}
