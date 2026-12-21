import type { ListRequest, PaginationRequest } from './common';

export interface Section {
  id: string;
  userId: string;
  projectId: string;
  addedAt: string;
  updatedAt: string | null;
  archivedAt: string | null;
  name: string;
  description: string | null;
  orderKey: string | null;
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  sectionOrder?: number;
}

export interface GetSectionsRequest extends ListRequest {
  projectId?: string;
}

export interface GetSectionsPageRequest extends Omit<GetSectionsRequest, 'limit'>, PaginationRequest {}

export interface GetArchivedSectionsRequest extends ListRequest {
  projectId: string;
}

export interface GetArchivedSectionsPageRequest extends Omit<GetArchivedSectionsRequest, 'limit'>, PaginationRequest {}

export interface CreateSectionRequest {
  name: string;
  projectId: string;
  order?: number;
}

export interface UpdateSectionRequest {
  sectionId: string;
  name: string;
}
