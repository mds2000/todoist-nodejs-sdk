// An empty filter must never mean "no filter": the caller could then close or delete tasks of the whole account.
import { Todoist, TodoistError } from '../index';
import { calledUrl, noContentResponse, okResponse } from './helpers';

const byFilter = { query: 'today' };
const byName = { query: 'Week *' };
const completed = { sortBy: 'completionDate', since: '2025-01-01T00:00:00Z', until: '2025-02-01T00:00:00Z' };

const activityFilters = [
  'objectType',
  'objectId',
  'eventType',
  'objectEventTypes',
  'parentProjectId',
  'parentTaskId',
  'initiatorId',
  'dateFrom',
  'dateTo',
];

/** Every list method with optional filters: resource, method, required arguments and filters. */
const listMethods: [string, string, object, string[]][] = [
  ['tasks', 'getTasks', {}, ['projectId', 'sectionId', 'parentId', 'label']],
  ['tasks', 'getTasksPage', {}, ['projectId', 'sectionId', 'parentId', 'label']],
  ['tasks', 'getTasksByFilter', byFilter, ['projectId', 'sectionId', 'parentId']],
  ['tasks', 'getTasksByFilterPage', byFilter, ['projectId', 'sectionId', 'parentId']],
  ['tasks', 'getCompletedTasks', completed, ['projectId', 'sectionId']],
  ['tasks', 'getCompletedTasksPage', completed, ['projectId', 'sectionId']],
  ['sections', 'getSections', {}, ['projectId']],
  ['sections', 'getSectionsPage', {}, ['projectId']],
  ['sections', 'searchSections', byName, ['projectId']],
  ['sections', 'searchSectionsPage', byName, ['projectId']],
  ['reminders', 'getReminders', {}, ['taskId']],
  ['reminders', 'getRemindersPage', {}, ['taskId']],
  ['activities', 'getActivities', {}, activityFilters],
  ['activities', 'getActivitiesPage', {}, activityFilters],
];

const filterCases = listMethods.flatMap(([resource, method, required, filters]) =>
  filters.map((filter) => ({ resource, method, required, filter })),
);

describe('Empty filters', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const call = (resource: string, method: string, request: object): Promise<unknown> =>
    (todoist as any)[resource][method](request);

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn().mockResolvedValue(okResponse({ results: [], next_cursor: null }));
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(filterCases)('$method rejects an empty or null $filter', async ({ resource, method, required, filter }) => {
    for (const value of ['', null]) {
      const promise = call(resource, method, { ...required, [filter]: value });
      await expect(promise).rejects.toThrow(new TodoistError(`${filter} must not be empty in ${method}`));
      await expect(promise).rejects.toBeInstanceOf(TodoistError);
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it.each(filterCases)('$method ignores an undefined $filter', async ({ resource, method, required, filter }) => {
    await call(resource, method, { ...required, [filter]: undefined });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(calledUrl(mockFetch).search).not.toMatch(/_id|label/);
  });

  describe('ids', () => {
    it('returns an empty result for an empty list, without calling the API', async () => {
      await expect(todoist.tasks.getTasks({ ids: [] })).resolves.toEqual([]);
      await expect(todoist.tasks.getTasksPage({ ids: [] })).resolves.toEqual({ results: [], nextCursor: null });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it.each(['getTasks', 'getTasksPage'])('%s rejects null and lists with an empty ID', async (method) => {
      for (const ids of [null, [''], ['1', '']]) {
        await expect(call('tasks', method, { ids })).rejects.toThrow(`ids must not be empty in ${method}`);
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('still validates the other arguments when the list is empty', async () => {
      await expect(todoist.tasks.getTasks({ ids: [], projectId: '' })).rejects.toThrow('projectId must not be empty');
      await expect(todoist.tasks.getTasks({ ids: [], limit: 0 })).rejects.toThrow('limit must be a positive integer');
    });
  });

  describe('moveTask', () => {
    it('requires a destination', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      for (const destination of [{}, { projectId: '' }, { sectionId: '' }, { parentId: '' }]) {
        await expect(todoist.tasks.moveTask({ taskId: '1', ...destination })).rejects.toThrow(
          new TodoistError('projectId, sectionId or parentId is required to moveTask'),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
