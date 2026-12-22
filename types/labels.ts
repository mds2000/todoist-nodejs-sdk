import type { ListRequest, PaginationRequest } from './common';

/** Personal label. Tasks refer to labels by name, not by ID. */
export interface Label {
  id: string;
  name: string;
  /** Color name, such as `berry_red`. Todoist can add more: show an unknown one as `charcoal`. */
  color: string;
  /**
   * Position in the label list: labels sort by comparing keys as text. `null` in accounts that Todoist has not migrated
   * yet, whose labels are listed last.
   */
  orderKey: string | null;
  isFavorite: boolean;
}

export interface GetLabelsRequest extends ListRequest {}

export interface GetLabelsPageRequest extends PaginationRequest {}

export interface SearchLabelsRequest extends ListRequest {
  /**
   * Text to match against the whole label name, from 1 to 1024 characters. Case-insensitive. `*` is a wildcard:
   * `priority-*`, or `*text*` for names that contain the text. Write `\*` for a literal asterisk and `\\` for a
   * literal backslash; in a JavaScript string, escape each backslash too: `'5\\*'`.
   */
  query: string;
}

export interface SearchLabelsPageRequest extends Omit<SearchLabelsRequest, 'limit'>, PaginationRequest {}

export interface CreateLabelRequest {
  /** From 1 to 128 characters. */
  name: string;
  /** Color name, such as `berry_red`, or its numeric ID. `charcoal` by default. */
  color?: string | number;
  /** `false` by default. */
  isFavorite?: boolean;
  /**
   * Position in the label list, 100 characters at most: labels sort by comparing keys as text. Omit it to add the label
   * at the bottom.
   */
  orderKey?: string;
}

/** Besides `labelId`, at least one field is required. */
export interface UpdateLabelRequest {
  labelId: string;
  /** From 1 to 128 characters. */
  name?: string;
  /** Color name, such as `berry_red`, or its numeric ID. */
  color?: string | number;
  isFavorite?: boolean;
  /** Position in the label list, 100 characters at most: labels sort by comparing keys as text. */
  orderKey?: string;
}

export interface GetSharedLabelsRequest extends ListRequest {
  /** `true` leaves out the names of your personal labels. `false` by default. */
  omitPersonal?: boolean;
}

export interface GetSharedLabelsPageRequest extends Omit<GetSharedLabelsRequest, 'limit'>, PaginationRequest {}

export interface RenameSharedLabelRequest {
  /** Current name of the shared label. */
  name: string;
  /** Name that replaces it on the tasks. Todoist cuts it to 128 characters without an error. */
  newName: string;
}
