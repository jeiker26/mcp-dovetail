import type { DovetailProject } from "../dovetailClient/types.js";

export interface NormalizedProject {
  id: string;
  title: string;
  author?: string;
  folderId?: string;
  createdAt: string;
  updatedAt?: string;
  url?: string;
}

export function normalizeProject(raw: DovetailProject): NormalizedProject {
  return {
    id: raw.id,
    title: raw.title,
    author: raw.author?.name ?? raw.author?.email,
    folderId: raw.folder_id,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.url ?? `https://dovetail.com/projects/${raw.id}`,
  };
}
