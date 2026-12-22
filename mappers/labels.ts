import type { Label } from '../types';
import type { RawLabel } from '../raw';
import { nullable } from './common';

export const mapLabel = (l: RawLabel): Label => ({
  id: l.id,
  name: l.name,
  color: l.color,
  orderKey: nullable(l.order_key),
  isFavorite: Boolean(l.is_favorite),
});
