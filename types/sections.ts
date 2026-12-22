import type { ListRequest, PaginationRequest } from './common';

/** Group of tasks inside a project. */
export interface Section {
  id: string;
  /** ID of the user who owns the section. */
  userId: string;
  projectId: string;
  /** Creation date and time in ISO 8601 format, e.g. `2025-01-15T10:30:00Z`. */
  addedAt: string;
  /** Date and time in ISO 8601 format, or `null` if unknown. */
  updatedAt: string | null;
  /** Date and time in ISO 8601 format, or `null` if the section is active. */
  archivedAt: string | null;
  name: string;
  /** `null` when the section has none. */
  description: string | null;
  /**
   * Position in the project: sections sort by comparing keys as text. `null` in projects that Todoist has not migrated
   * yet.
   */
  orderKey: string | null;
  /** Whether the section is collapsed in the user's view. */
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  sectionOrder?: number;
}

export interface GetSectionsRequest extends ListRequest {
  /** Only return the sections of this project. Omit it to get those of all projects. */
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
  /**
   * Position in the project. The API documentation does not list this parameter for new sections, so Todoist may ignore
   * it.
   */
  order?: number;
}

export interface UpdateSectionRequest {
  sectionId: string;
  name: string;
}
