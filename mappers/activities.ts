import type { ActivityEvent, ActivityExtraData, ActivityObjectType } from '../types';
import type { RawActivityEvent } from '../raw';
import { nullable } from './common';

/** The API still uses the old names of tasks and comments. */
const rawObjectTypes: Record<string, string> = { task: 'item', comment: 'note' };
const objectTypes: Record<string, string> = { item: 'task', note: 'comment' };

/** SDK object type to API one. Keeps the `!` that negates a filter. */
export const toRawObjectType = (type: string): string =>
  type.startsWith('!') ? `!${toRawObjectType(type.slice(1))}` : (rawObjectTypes[type] ?? type);

const toCamelCase = (key: string): string => key.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());

/** The fields are a loose object in the spec, so all of them are kept, including the ones the SDK does not know. */
const mapExtraData = (extraData: Record<string, unknown>): ActivityExtraData =>
  Object.fromEntries(
    Object.entries(extraData).map(([key, value]) => [
      toCamelCase(key),
      typeof value === 'number' && /_u?id$/.test(key) ? String(value) : value,
    ]),
  );

export const mapActivityEvent = (e: RawActivityEvent): ActivityEvent => ({
  id: e.id === undefined || e.id === null ? null : String(e.id),
  objectType: (objectTypes[e.object_type] ?? e.object_type) as ActivityObjectType,
  objectId: e.object_id,
  eventType: e.event_type,
  eventDate: e.event_date,
  parentProjectId: nullable(e.parent_project_id),
  parentTaskId: nullable(e.parent_item_id),
  initiatorId: nullable(e.initiator_id),
  extraData: e.extra_data ? mapExtraData(e.extra_data) : null,
});
