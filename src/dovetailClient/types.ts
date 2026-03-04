/**
 * Typed representations of Dovetail API resources.
 */

export interface DovetailProject {
  id: string;
  title: string;
  author?: DovetailUser;
  created_at: string;
  updated_at?: string;
  deleted?: boolean;
  folder_id?: string;
  url?: string;
}

export interface DovetailUser {
  id: string;
  name?: string;
  email?: string;
}

export interface DovetailInsight {
  id: string;
  title: string;
  content?: string;
  project_id?: string;
  tags?: DovetailTag[];
  created_at: string;
  updated_at?: string;
  url?: string;
}

export interface DovetailHighlight {
  id: string;
  content: string;
  note_id?: string;
  project_id?: string;
  tags?: DovetailTag[];
  created_at: string;
  updated_at?: string;
  url?: string;
}

export interface DovetailNote {
  id: string;
  title: string;
  content?: string;
  project_id?: string;
  tags?: DovetailTag[];
  created_at: string;
  updated_at?: string;
  url?: string;
}

export interface DovetailTag {
  id: string;
  title: string;
  description?: string;
  highlight_count?: number;
  created_at: string;
  updated_at?: string;
}

export interface DovetailPaginatedResponse<T> {
  data: T[];
  nextCursor?: string;
  hasMore?: boolean;
  total?: number;
}

export interface DovetailSingleResponse<T> {
  data: T;
}

export interface DovetailErrorResponse {
  error: string;
  message?: string;
  status?: number;
}
