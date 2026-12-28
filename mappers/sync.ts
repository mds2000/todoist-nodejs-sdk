import type { RawSyncComment, RawSyncLabel, RawSyncResponse } from '../raw';
import type { FileAttachment, SyncComment, SyncLabel, SyncReadResult } from '../types';
import { mapComment, toRawFileAttachment } from './comments';
import { nullable } from './common';
import { mapFilter } from './filters';
import { mapLabel } from './labels';
import { mapProject } from './projects';
import { mapReminder } from './reminders';
import { mapSection } from './sections';
import { mapTask } from './tasks';
import { mapUser } from './user';

const mapSyncLabel = (l: RawSyncLabel): SyncLabel => ({ ...mapLabel(l), isDeleted: Boolean(l.is_deleted) });

const mapSyncComment = (c: RawSyncComment): SyncComment => ({
  ...mapComment(c),
  taskId: nullable(c.item_id),
  projectId: nullable(c.project_id),
});

/** Lists every resource by hand, so that nothing else in the response, such as credentials, reaches the result. */
export const mapSyncRead = (r: RawSyncResponse): SyncReadResult => ({
  syncToken: r.sync_token,
  fullSync: Boolean(r.full_sync),
  tasks: (r.items ?? []).map(mapTask),
  projects: (r.projects ?? []).map(mapProject),
  sections: (r.sections ?? []).map(mapSection),
  labels: (r.labels ?? []).map(mapSyncLabel),
  comments: [...(r.notes ?? []), ...(r.project_notes ?? [])].map(mapSyncComment),
  reminders: (r.reminders ?? []).map(mapReminder),
  filters: (r.filters ?? []).map(mapFilter),
  user: r.user ? mapUser(r.user) : null,
});

const toSnakeCase = (key: string): string => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Converts the names of the arguments of a command to the wire format. Nested objects are sent as they are, because the
 * keys of some are IDs (`ids_to_orders`), except the two that have a public type with camelCase fields.
 */
export const toRawCommandArgs = (args: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(args).map(([key, value]) => {
      if (key === 'due' && isObject(value)) return [key, toRawCommandArgs(value)];
      if (key === 'fileAttachment' && isObject(value)) {
        return ['file_attachment', toRawFileAttachment(value as FileAttachment)];
      }
      return [toSnakeCase(key), value];
    }),
  );
