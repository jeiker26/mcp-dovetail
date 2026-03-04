import type { DovetailData } from "../dovetailClient/types.js";

export interface NormalizedData {
  id: string;
  title: string;
  content?: string;
  projectId?: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  url?: string;
}

export function normalizeData(raw: DovetailData): NormalizedData {
  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    projectId: raw.project_id,
    tags: raw.tags?.map((t) => t.title) ?? [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.url ?? `https://dovetail.com/data/${raw.id}`,
  };
}
