import { ActivityEvent, GetActivitiesRequest, Todoist, TodoistError } from '../index';
import { API, calledUrl, errorResponse, okResponse, rawActivityEvent } from './helpers';

const expectedEvent: ActivityEvent = {
  id: '123456789',
  objectType: 'task',
  objectId: '6XGgmFVcrG5RRjVr',
  eventType: 'completed',
  eventDate: '2025-02-12T12:00:00Z',
  parentProjectId: '6XGgm6PHrGgMpCFX',
  parentTaskId: null,
  initiatorId: null,
  extraData: { content: 'Buy milk' },
};

describe('Todoist Activities', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const sentParams = (n = 0) => Object.fromEntries(calledUrl(mockFetch, n).searchParams);

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn().mockResolvedValue(okResponse({ results: [], next_cursor: null }));
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getActivitiesPage', () => {
    it('sends every filter with its API name and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawActivityEvent()], next_cursor: 'n.c' }));
      const page = await todoist.activities.getActivitiesPage({
        objectType: 'task',
        objectId: 't1',
        eventType: 'completed',
        objectEventTypes: [{ objectType: 'task', eventType: 'completed' }],
        parentProjectId: 'p1',
        parentTaskId: 't2',
        includeParentObject: true,
        includeChildObjects: false,
        initiatorId: 'u1',
        hasInitiator: true,
        workspaceId: '123',
        annotateComments: true,
        annotateParents: false,
        dateFrom: '2026-01-01T00:00:00+01:00',
        dateTo: '2026-02-01T00:00:00Z',
        cursor: 'a.b',
        limit: 20,
      });
      const url = calledUrl(mockFetch);
      expect(url.origin + url.pathname).toBe(`${API}activities`);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(sentParams()).toEqual({
        object_type: 'item',
        object_id: 't1',
        event_type: 'completed',
        object_event_types: '["item:completed"]',
        parent_project_id: 'p1',
        parent_item_id: 't2',
        include_parent_object: 'true',
        include_child_objects: 'false',
        initiator_id: 'u1',
        initiator_id_null: 'false',
        workspace_id: '123',
        annotate_notes: 'true',
        annotate_parents: 'false',
        date_from: '2026-01-01T00:00:00+01:00',
        date_to: '2026-02-01T00:00:00Z',
        cursor: 'a.b',
        limit: '20',
      });
      expect(page).toEqual({ results: [expectedEvent], nextCursor: 'n.c' });
    });

    it('sends no params by default', async () => {
      await expect(todoist.activities.getActivitiesPage()).resolves.toEqual({ results: [], nextCursor: null });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}activities`);
    });

    it.each<[GetActivitiesRequest, Record<string, string>]>([
      [{ objectType: 'comment' }, { object_type: 'note' }],
      [{ objectType: 'section' }, { object_type: 'section' }],
      [{ objectType: '!task' }, { object_type: '!item' }],
      [{ eventType: '!deleted' }, { event_type: '!deleted' }],
      [{ eventType: 'future_event' }, { event_type: 'future_event' }],
      [
        {
          objectEventTypes: [
            { objectType: 'task' },
            { eventType: 'deleted' },
            { objectType: 'comment', eventType: 'added' },
          ],
        },
        { object_event_types: '["item:",":deleted","note:added"]' },
      ],
      [{ parentProjectId: ['p1', 'p2'] }, { parent_project_id: '["p1","p2"]' }],
      [{ initiatorId: ['!1', '!2'] }, { initiator_id: '["!1","!2"]' }],
      [{ hasInitiator: false }, { initiator_id_null: 'true' }],
      [{ workspaceId: null }, { workspace_id: 'null' }],
      [{ workspaceId: [null, '12345678901234567890'] }, { workspace_id: '[null,12345678901234567890]' }],
      [
        { objectId: 't1', objectEventTypes: [{ objectType: 'task' }] },
        { object_id: 't1', object_event_types: '["item:"]' },
      ],
    ])('sends %j', async (request, params) => {
      await todoist.activities.getActivitiesPage(request);
      expect(sentParams()).toEqual(params);
    });

    it('translates object types and keeps unknown values', async () => {
      mockFetch.mockResolvedValue(
        okResponse({
          results: [
            rawActivityEvent({ object_type: 'note', parent_item_id: 't1', initiator_id: 'u1' }),
            rawActivityEvent({ object_type: 'project' }),
            rawActivityEvent({ object_type: 'future_object', event_type: 'future_event' }),
          ],
          next_cursor: null,
        }),
      );
      const { results } = await todoist.activities.getActivitiesPage();
      expect(results).toEqual([
        { ...expectedEvent, objectType: 'comment', parentTaskId: 't1', initiatorId: 'u1' },
        { ...expectedEvent, objectType: 'project' },
        { ...expectedEvent, objectType: 'future_object', eventType: 'future_event' },
      ]);
    });

    it('maps extra_data to camelCase, with string IDs and without losing unknown fields', async () => {
      const extra_data = {
        last_due_date: null,
        priority: 4,
        responsible_uid: 1234567,
        source_project_id: 'p1',
        future_field: { nested_key: 1 },
      };
      mockFetch.mockResolvedValue(okResponse({ results: [rawActivityEvent({ extra_data })], next_cursor: null }));
      const { results } = await todoist.activities.getActivitiesPage();
      expect(results[0]?.extraData).toEqual({
        lastDueDate: null,
        priority: 4,
        responsibleUid: '1234567',
        sourceProjectId: 'p1',
        futureField: { nested_key: 1 },
      });
    });

    it('returns null for the optional fields that the API omits', async () => {
      const { object_type, object_id, event_type, event_date } = rawActivityEvent();
      mockFetch.mockResolvedValue(
        okResponse({ results: [{ object_type, object_id, event_type, event_date }], next_cursor: null }),
      );
      const { results } = await todoist.activities.getActivitiesPage();
      expect(results).toEqual([{ ...expectedEvent, id: null, parentProjectId: null, extraData: null }]);
    });

    it('throws the API error', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden', error_tag: 'FORBIDDEN' }));
      await expect(todoist.activities.getActivitiesPage()).rejects.toMatchObject({
        name: 'TodoistError',
        status: 403,
        errorTag: 'FORBIDDEN',
      });
    });
  });

  describe('getActivities', () => {
    it('walks every page keeping the filters', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawActivityEvent({ id: 1 })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawActivityEvent({ id: 2 })], next_cursor: null }));
      const events = await todoist.activities.getActivities({ objectType: 'task', dateFrom: '2026-01-01' });
      expect(events.map((e) => e.id)).toEqual(['1', '2']);
      const filters = { object_type: 'item', date_from: '2026-01-01', limit: '200' };
      expect(sentParams()).toEqual(filters);
      expect(sentParams(1)).toEqual({ ...filters, cursor: 'c2.x' });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ results: [rawActivityEvent({ id: 1 }), rawActivityEvent({ id: 2 })], next_cursor: 'c.x' }),
      );
      await expect(todoist.activities.getActivities({ limit: 1 })).resolves.toHaveLength(1);
      expect(sentParams()).toEqual({ limit: '1' });
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe.each(['getActivities', 'getActivitiesPage'] as const)('%s validation', (method) => {
    it.each<[string, object]>([
      ['parentProjectId', { parentProjectId: [] }],
      ['parentProjectId', { parentProjectId: ['p1', ''] }],
      ['initiatorId', { initiatorId: [] }],
      ['initiatorId', { initiatorId: '!' }],
      ['initiatorId', { initiatorId: [null] }],
      ['workspaceId', { workspaceId: '' }],
      ['workspaceId', { workspaceId: [] }],
      ['workspaceId', { workspaceId: [undefined] }],
      ['objectEventTypes', { objectEventTypes: [] }],
      ['objectEventTypes', { objectEventTypes: [{}] }],
      ['objectEventTypes', { objectEventTypes: [{ objectType: '', eventType: 'added' }] }],
    ])('rejects an empty %s: %j', async (filter, request) => {
      await expect(todoist.activities[method](request)).rejects.toThrow(
        new TodoistError(`${filter} must not be empty in ${method}`),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('requires the type of objectId', async () => {
      const requests: GetActivitiesRequest[] = [
        { objectId: 't1' },
        { objectId: 't1', objectEventTypes: [{ eventType: 'added' }] },
        { objectId: 't1', objectEventTypes: [{ objectType: 'task' }, { objectType: 'comment' }] },
      ];
      for (const request of requests) {
        await expect(todoist.activities[method](request)).rejects.toThrow(
          new TodoistError(`objectType is required to ${method} with objectId`),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
