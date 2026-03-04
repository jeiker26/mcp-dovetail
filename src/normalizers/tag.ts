import type { DovetailTag } from "../dovetailClient/types.js";

export interface NormalizedTag {
  id: string;
  title: string;
  description?: string;
  highlightCount: number;
  createdAt: string;
}

export function normalizeTag(raw: DovetailTag): NormalizedTag {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    highlightCount: raw.highlight_count ?? 0,
    createdAt: raw.created_at,
  };
}
