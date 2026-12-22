import type { Section } from '../types';
import type { RawSection } from '../raw';
import { nullable } from './common';

export const mapSection = (s: RawSection): Section => ({
  id: s.id,
  userId: s.user_id,
  projectId: s.project_id,
  addedAt: s.added_at,
  updatedAt: nullable(s.updated_at),
  archivedAt: nullable(s.archived_at),
  name: s.name,
  description: nullable(s.description),
  orderKey: nullable(s.order_key),
  isCollapsed: Boolean(s.is_collapsed),
  isArchived: Boolean(s.is_archived),
  isDeleted: Boolean(s.is_deleted),
});
