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
