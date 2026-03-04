import type { DovetailInsight } from "../dovetailClient/types.js";

export interface NormalizedInsight {
  id: string;
  title: string;
  content?: string;
  projectId?: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  url?: string;
}

export function normalizeInsight(raw: DovetailInsight): NormalizedInsight {
  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    projectId: raw.project_id,
    tags: raw.tags?.map((t) => t.title) ?? [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.url ?? `https://dovetail.com/insights/${raw.id}`,
  };
}
