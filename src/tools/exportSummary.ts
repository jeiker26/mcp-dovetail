import { z } from "zod";
import type { DovetailClient } from "../dovetailClient/client.js";
import { normalizeProject } from "../normalizers/project.js";
import { normalizeInsight } from "../normalizers/insight.js";
import { normalizeHighlight } from "../normalizers/highlight.js";
import { normalizeData } from "../normalizers/data.js";
import { normalizeTag } from "../normalizers/tag.js";
import { logger } from "../logger.js";

export const exportSummarySchema = z.object({
  projectId: z.string().min(1).describe("The Dovetail project ID to summarize"),
  includeData: z.boolean().optional().describe("Include data items (notes/transcripts) in the summary (default true)"),
  includeInsights: z.boolean().optional().describe("Include insights in the summary (default true)"),
  includeHighlights: z.boolean().optional().describe("Include highlights in the summary (default true)"),
  includeTags: z.boolean().optional().describe("Include tag statistics in the summary (default true)"),
  itemLimit: z.number().int().min(1).max(100).optional().describe("Max items per category (default 50)"),
});

export type ExportSummaryInput = z.infer<typeof exportSummarySchema>;

export async function exportSummary(client: DovetailClient, input: ExportSummaryInput) {
  const start = Date.now();
  logger.info("tool:exportSummary called", { projectId: input.projectId });

  const limit = input.itemLimit ?? 50;
  const includeInsights = input.includeInsights ?? true;
  const includeData = input.includeData ?? true;
  const includeHighlights = input.includeHighlights ?? true;
  const includeTags = input.includeTags ?? true;

  const [projectRes, insightsRes, dataRes, highlightsRes, tagsRes] = await Promise.allSettled([
    client.getProject(input.projectId),
    includeInsights
      ? client.listInsights({ page: { limit }, filter: { project_id: input.projectId } })
      : Promise.resolve(null),
    includeData
      ? client.listData({ page: { limit }, filter: { project_id: input.projectId } })
      : Promise.resolve(null),
    includeHighlights
      ? client.listHighlights({ page: { limit }, project_id: input.projectId })
      : Promise.resolve(null),
    includeTags ? client.listTags({ page: { limit: 100 } }) : Promise.resolve(null),
  ]);

  const project = projectRes.status === "fulfilled" ? normalizeProject(projectRes.value.data) : null;
  const insights = insightsRes.status === "fulfilled" && insightsRes.value ? insightsRes.value.data.map(normalizeInsight) : [];
  const data = dataRes.status === "fulfilled" && dataRes.value ? dataRes.value.data.map(normalizeData) : [];
  const highlights = highlightsRes.status === "fulfilled" && highlightsRes.value ? highlightsRes.value.data.map(normalizeHighlight) : [];
  const tags = tagsRes.status === "fulfilled" && tagsRes.value ? tagsRes.value.data.map(normalizeTag) : [];

  logger.info("tool:exportSummary completed", {
    toolName: "dovetail.exportSummary",
    projectId: input.projectId,
    insightCount: insights.length,
    dataCount: data.length,
    highlightCount: highlights.length,
    tagCount: tags.length,
    durationMs: Date.now() - start,
  });

  return {
    project,
    summary: {
      insightCount: insights.length,
      dataCount: data.length,
      highlightCount: highlights.length,
      tagCount: tags.length,
    },
    insights,
    data,
    highlights,
    tags,
  };
}
