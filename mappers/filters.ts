import type { RawFilter } from '../raw';
import type { Filter } from '../types';
import { nullable } from './common';

export const mapFilter = (f: RawFilter): Filter => ({
  id: f.id,
  name: f.name,
  query: f.query,
  description: f.description ?? '',
  color: f.color,
  orderKey: nullable(f.order_key),
  isDeleted: Boolean(f.is_deleted),
  isFavorite: Boolean(f.is_favorite),
  isFrozen: Boolean(f.is_frozen),
});
