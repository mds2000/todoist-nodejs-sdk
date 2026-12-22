import type { ListRequest, PaginationRequest } from './common';

export interface Label {
  id: string;
  name: string;
  color: string;
  orderKey: string | null;
  isFavorite: boolean;
}

export interface GetLabelsRequest extends ListRequest {}

export interface GetLabelsPageRequest extends PaginationRequest {}

export interface SearchLabelsRequest extends ListRequest {
  /**
   * Text to match against label names, from 1 to 1024 characters. Case-insensitive, and literal except for `*`, which
   * is a wildcard: `priority-*`. Write `\*` for a literal asterisk and `\\` for a literal backslash; in a JavaScript
   * string, escape each backslash too: `'5\\*'`.
   */
  query: string;
}

export interface SearchLabelsPageRequest extends Omit<SearchLabelsRequest, 'limit'>, PaginationRequest {}

export interface CreateLabelRequest {
  name: string;
  /** Color name, such as `berry_red`, or its numeric ID. `charcoal` by default. */
  color?: string | number;
  /** `false` by default. */
  isFavorite?: boolean;
  /** Position in the label list: labels sort by comparing keys as text. Omit it to add the label at the bottom. */
  orderKey?: string;
}

/** Besides `labelId`, at least one field is required. */
export interface UpdateLabelRequest {
  labelId: string;
  name?: string;
  /** Color name, such as `berry_red`, or its numeric ID. */
  color?: string | number;
  isFavorite?: boolean;
  /** Position in the label list: labels sort by comparing keys as text. */
  orderKey?: string;
}
