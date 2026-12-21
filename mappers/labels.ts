import type { Label } from '../types';
import { nullable } from './common';

export const mapLabel = (l: any): Label => ({
  id: l.id,
  name: l.name,
  color: l.color,
  orderKey: nullable(l.order_key),
  isFavorite: Boolean(l.is_favorite),
});
