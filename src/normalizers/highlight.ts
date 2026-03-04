import type { DovetailHighlight } from "../dovetailClient/types.js";

export interface NormalizedHighlight {
  id: string;
  content: string;
  noteId?: string;
  projectId?: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  url?: string;
}

export function normalizeHighlight(raw: DovetailHighlight): NormalizedHighlight {
  return {
    id: raw.id,
    content: raw.content,
    noteId: raw.note_id,
    projectId: raw.project_id,
    tags: raw.tags?.map((t) => t.title) ?? [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.url ?? `https://dovetail.com/highlights/${raw.id}`,
  };
}
