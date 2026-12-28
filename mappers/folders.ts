import type { RawFolder } from '../raw';
import type { Folder } from '../types';
import { nullable } from './common';

export const mapFolder = (f: RawFolder): Folder => ({
  id: f.id,
  name: f.name,
  workspaceId: f.workspace_id,
  defaultOrderKey: nullable(f.default_order_key),
  isDeleted: Boolean(f.is_deleted),
});
