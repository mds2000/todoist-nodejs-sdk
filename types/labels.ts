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
