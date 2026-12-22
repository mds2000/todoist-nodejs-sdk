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

export interface SearchSectionsRequest extends ListRequest {
  /**
   * Text to match against the whole section name, from 1 to 1024 characters. Case-insensitive. `*` is a wildcard:
   * `Week *`, or `*text*` for names that contain the text. Write `\*` for a literal asterisk and `\\` for a literal
   * backslash; in a JavaScript string, escape each backslash too: `'Draft\\*'`.
   */
  query: string;
  /** Search only in this project. Omit it to search in all projects. */
  projectId?: string;
}

export interface SearchSectionsPageRequest extends Omit<SearchSectionsRequest, 'limit'>, PaginationRequest {}

export interface CreateSectionRequest {
  name: string;
  projectId: string;
  order?: number;
}

export interface UpdateSectionRequest {
  sectionId: string;
  name: string;
}
