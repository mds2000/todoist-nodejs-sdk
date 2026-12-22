import { HttpClient, Method, resources } from '../http';
import { mapActivityEvent, toRawObjectType } from '../mappers/activities';
import { mapPage } from '../mappers/common';
import { collectAllPages } from '../pagination';
import type { QueryKeys, RawActivityEvent, RawPage } from '../raw';
import {
  TodoistError,
  type ActivityEvent,
  type ActivityObjectEventType,
  type GetActivitiesPageRequest,
  type GetActivitiesRequest,
  type Paginated,
} from '../types';
import { validateFilters } from '../validation';

const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === '' || value === '!';

/** An entry without types would match every event. */
const isEmptyObjectEventType = (entry: ActivityObjectEventType): boolean => {
  const types = [entry?.objectType, entry?.eventType].filter((type) => type !== undefined);
  return types.length === 0 || types.some(isEmpty);
};

/** An empty list throws: it could mean "none of these" or, with `!`, "exclude nothing", which is the whole log. */
const validateList = <T>(filter: string, list: T[], isEmptyEntry: (entry: T) => boolean, method: string): void => {
  if (list.length === 0 || list.some(isEmptyEntry)) {
    throw new TodoistError(`${filter} must not be empty in ${method}`);
  }
};

const validateActivityFilters = (request: Omit<GetActivitiesRequest, 'limit'>, method: string): void => {
  validateFilters(
    request,
    [
      'objectType',
      'objectId',
      'eventType',
      'objectEventTypes',
      'parentProjectId',
      'parentTaskId',
      'initiatorId',
      'hasInitiator',
      'dateFrom',
      'dateTo',
    ],
    method,
  );

  const { objectType, objectId, objectEventTypes, parentProjectId, initiatorId, workspaceId } = request;
  for (const [filter, value] of Object.entries({ parentProjectId, initiatorId })) {
    if (value !== undefined) validateList(filter, [value].flat(), isEmpty, method);
  }
  if (workspaceId !== undefined) {
    validateList('workspaceId', [workspaceId].flat(), (id) => id !== null && isEmpty(id), method);
  }
  if (objectEventTypes !== undefined) {
    validateList('objectEventTypes', objectEventTypes, isEmptyObjectEventType, method);
  }

  if (objectId !== undefined && objectType === undefined) {
    const types = new Set(objectEventTypes?.map((entry) => entry.objectType));
    if (types.size !== 1 || types.has(undefined)) {
      throw new TodoistError(`objectType is required to ${method} with objectId`);
    }
  }
};

/** Lists travel as a JSON array in a single parameter. */
const toRawIds = (ids: string | string[] | undefined): string | undefined =>
  Array.isArray(ids) ? JSON.stringify(ids) : ids;

/** Unlike the other lists, the API types workspace IDs as integers. They are written as text to keep every digit. */
const toRawWorkspaceIds = (ids: GetActivitiesRequest['workspaceId']): string | undefined => {
  if (ids === undefined) return undefined;
  if (!Array.isArray(ids)) return ids ?? 'null';
  return `[${ids.map((id) => (id !== null && /^[1-9]\d*$/.test(id) ? id : JSON.stringify(id))).join(',')}]`;
};

const toRawObjectEventTypes = (entries: ActivityObjectEventType[]): string =>
  JSON.stringify(
    entries.map(({ objectType, eventType }) => `${objectType ? toRawObjectType(objectType) : ''}:${eventType ?? ''}`),
  );

export const createActivitiesResource = (http: HttpClient) => {
  const activities = {
    /**
     * Returns the events of the activity log (all pages), or at most `limit` events. The log can be very long and each
     * request returns 200 events at most, so set `dateFrom` and `dateTo`, or `limit`.
     *
     * The user's plan decides whether the log is available and how many days of history it keeps.
     *
     * Throws `TodoistError` before the request when a filter is empty, when `objectId` has no object type or when
     * `limit` is not a positive integer. API errors have a `status`: 400 for a filter that is not valid, 401 for a token
     * that is not valid, 403 when access is denied and 429 when there are too many requests (see `retryAfter`).
     *
     * @example
     * // Tasks completed in January
     * const events = await todoist.activities.getActivities({
     *   objectType: 'task',
     *   eventType: 'completed',
     *   dateFrom: '2026-01-01T00:00:00Z',
     *   dateTo: '2026-02-01T00:00:00Z', // exclusive
     * });
     */
    getActivities: async (request: GetActivitiesRequest = {}): Promise<ActivityEvent[]> => {
      validateActivityFilters(request, 'getActivities');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages(
        (cursor, limit) => activities.getActivitiesPage({ ...filters, cursor, limit }),
        maxResults,
      );
    },
    /**
     * Returns one page of the activity log. For the next page, pass `nextCursor` back as `cursor` with the same filters,
     * until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * Throws `TodoistError` in the same cases as `getActivities`, except that the API checks `limit`.
     *
     * @example
     * const filters = { parentProjectId: 'project-id', dateFrom: '2026-01-01T00:00:00Z' };
     * const first = await todoist.activities.getActivitiesPage({ ...filters, limit: 100 });
     * if (first.nextCursor) {
     *   const second = await todoist.activities.getActivitiesPage({ ...filters, limit: 100, cursor: first.nextCursor });
     * }
     */
    getActivitiesPage: async (request: GetActivitiesPageRequest = {}): Promise<Paginated<ActivityEvent>> => {
      validateActivityFilters(request, 'getActivitiesPage');

      const response = await http.callTodoistApi<RawPage<RawActivityEvent>>({
        resource: resources.activities,
        method: Method.Get,
        query: {
          object_type: request.objectType && toRawObjectType(request.objectType),
          object_id: request.objectId,
          event_type: request.eventType,
          object_event_types: request.objectEventTypes && toRawObjectEventTypes(request.objectEventTypes),
          parent_project_id: toRawIds(request.parentProjectId),
          parent_item_id: request.parentTaskId,
          include_parent_object: request.includeParentObject,
          include_child_objects: request.includeChildObjects,
          initiator_id: toRawIds(request.initiatorId),
          initiator_id_null: request.hasInitiator === undefined ? undefined : !request.hasInitiator,
          workspace_id: toRawWorkspaceIds(request.workspaceId),
          annotate_notes: request.annotateComments,
          annotate_parents: request.annotateParents,
          date_from: request.dateFrom,
          date_to: request.dateTo,
          cursor: request.cursor,
          limit: request.limit,
        } satisfies QueryKeys<'get_activity_logs_api_v1_activities_get'>,
      });
      return mapPage(response, mapActivityEvent);
    },
  };
  return activities;
};
