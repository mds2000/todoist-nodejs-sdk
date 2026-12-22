import { Todoist, TodoistError, Task } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawTask } from './helpers';

const expectedTask: Task = {
  id: '6X7rM8997g3RQmvh',
  userId: '2671355',
  projectId: '6Jf8VQXxpwv56VQ7',
  sectionId: '3Ty8VQXxpwv28PK3',
  parentId: null,
  addedByUid: '2671355',
  assignedByUid: null,
  responsibleUid: null,
  labels: ['work', 'urgent'],
  deadline: { date: '2025-02-20', lang: 'en' },
  duration: { amount: 30, unit: 'minute' },
  isCollapsed: false,
  checked: false,
  isDeleted: false,
  addedAt: '2025-01-10T08:00:00.000000Z',
  completedAt: null,
  completedByUid: null,
  updatedAt: '2025-01-17T10:30:00Z',
  due: { date: '2025-02-12', string: 'tomorrow', lang: 'en', isRecurring: false },
  priority: 4,
  childOrder: 3,
  orderKey: 'a0',
  content: 'Buy milk',
  description: 'Semi-skimmed',
  noteCount: 0,
  dayOrder: -1,
  completedCount: 0,
  postponedCount: 2,
};

describe('Todoist Tasks', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('task mapping', () => {
    it('maps every v1 field to camelCase and drops REST v2 fields', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));

      const task = await todoist.tasks.getTaskById('6X7rM8997g3RQmvh');

      expect(task).toEqual(expectedTask);
      for (const legacy of [
        'url',
        'commentCount',
        'isCompleted',
        'createdAt',
        'creatorId',
        'assigneeId',
        'assignerId',
        'order',
      ]) {
        expect(task).not.toHaveProperty(legacy);
      }
    });

    it('keeps nullable fields as explicit null', async () => {
      mockFetch.mockResolvedValue(
        okResponse(
          rawTask({
            section_id: null,
            added_by_uid: null,
            deadline: null,
            duration: null,
            due: null,
            added_at: null,
            updated_at: null,
            order_key: null,
          }),
        ),
      );

      const task = await todoist.tasks.getTaskById('x');

      expect(task.sectionId).toBeNull();
      expect(task.parentId).toBeNull();
      expect(task.addedByUid).toBeNull();
      expect(task.deadline).toBeNull();
      expect(task.duration).toBeNull();
      expect(task.due).toBeNull();
      expect(task.addedAt).toBeNull();
      expect(task.updatedAt).toBeNull();
      expect(task.orderKey).toBeNull();
      expect(task.completedAt).toBeNull();
    });

    it('maps recurring due dates with timezone, and completed tasks', async () => {
      mockFetch.mockResolvedValue(
        okResponse(
          rawTask({
            due: {
              date: '2025-02-12T09:00:00Z',
              is_recurring: true,
              lang: 'en',
              string: 'every day at 9am',
              timezone: 'Europe/Madrid',
            },
            duration: { amount: 1, unit: 'day' },
            checked: true,
            completed_at: '2025-02-12T09:10:00Z',
            completed_by_uid: '2671355',
            responsible_uid: '999',
            assigned_by_uid: '2671355',
          }),
        ),
      );

      const task = await todoist.tasks.getTaskById('x');

      expect(task.due).toEqual({
        date: '2025-02-12T09:00:00Z',
        string: 'every day at 9am',
        lang: 'en',
        isRecurring: true,
        timezone: 'Europe/Madrid',
      });
      expect(task.duration).toEqual({ amount: 1, unit: 'day' });
      expect(task.checked).toBe(true);
      expect(task.completedAt).toBe('2025-02-12T09:10:00Z');
      expect(task.completedByUid).toBe('2671355');
      expect(task.responsibleUid).toBe('999');
      expect(task.assignedByUid).toBe('2671355');
    });
  });

  describe('getTasksPage', () => {
    it('sends snake_case query params and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawTask()], next_cursor: 'abc.def' }));

      const page = await todoist.tasks.getTasksPage({
        projectId: 'p1',
        sectionId: 's1',
        parentId: 't0',
        label: 'work',
        ids: ['a', 'b', 'c'],
        cursor: 'cur.sor',
        limit: 10,
      });

      const url = calledUrl(mockFetch);
      expect(url.origin + url.pathname).toBe(`${API}tasks`);
      expect(Object.fromEntries(url.searchParams)).toEqual({
        project_id: 'p1',
        section_id: 's1',
        parent_id: 't0',
        label: 'work',
        ids: 'a,b,c',
        cursor: 'cur.sor',
        limit: '10',
      });
      expect(page).toEqual({ results: [expectedTask], nextCursor: 'abc.def' });
    });
  });

  describe('getTasks', () => {
    it('returns a mapped Task[] (same shape as 0.0.12 declared) walking every page', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawTask({ id: '1' })], next_cursor: 'c1.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawTask({ id: '2' })], next_cursor: null }));

      const tasks = await todoist.tasks.getTasks({ projectId: 'p1', ids: ['1', '2'] });

      expect(Array.isArray(tasks)).toBe(true);
      expect(tasks.map((t) => t.id)).toEqual(['1', '2']);
      expect(tasks[0]).toEqual({ ...expectedTask, id: '1' });
      expect(Object.fromEntries(calledUrl(mockFetch, 0).searchParams)).toEqual({
        project_id: 'p1',
        ids: '1,2',
        limit: '200',
      });
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        project_id: 'p1',
        ids: '1,2',
        limit: '200',
        cursor: 'c1.x',
      });
    });

    it('treats limit as the maximum number of results', async () => {
      mockFetch
        .mockResolvedValueOnce(
          okResponse({ results: [rawTask({ id: '1' }), rawTask({ id: '2' })], next_cursor: 'c1.x' }),
        )
        .mockResolvedValueOnce(okResponse({ results: [rawTask({ id: '3' })], next_cursor: 'c2.x' }));

      const tasks = await todoist.tasks.getTasks({ projectId: 'p1', limit: 3 });

      expect(tasks.map((t) => t.id)).toEqual(['1', '2', '3']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(calledUrl(mockFetch, 0).searchParams.get('limit')).toBe('3');
      expect(calledUrl(mockFetch, 1).searchParams.get('limit')).toBe('1');
    });

    it('can be called without filters', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));

      await expect(todoist.tasks.getTasks()).resolves.toEqual([]);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}tasks?limit=200`);
    });

    it('rejects an invalid limit', async () => {
      await expect(todoist.tasks.getTasks({ limit: 0 })).rejects.toThrow('limit must be a positive integer');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('sends the auth header', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.tasks.getTasks({ projectId: 'p1' });
      expect(mockFetch.mock.calls[0][1]).toEqual({
        method: 'GET',
        headers: { Authorization: 'Bearer test-api-key', 'Content-Type': 'application/json' },
        body: undefined,
      });
    });
  });

  describe('getTasksByFilterPage', () => {
    it('sends the filter as `query` (not `filter`) and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawTask()], next_cursor: 'n.c' }));

      const page = await todoist.tasks.getTasksByFilterPage({
        query: 'today | overdue',
        lang: 'en',
        limit: 25,
        cursor: 'a.b',
      });

      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/tasks/filter');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        query: 'today | overdue',
        lang: 'en',
        limit: '25',
        cursor: 'a.b',
      });
      expect(url.searchParams.has('filter')).toBe(false);
      expect(page).toEqual({ results: [expectedTask], nextCursor: 'n.c' });
    });

    it('forwards optional project/section/parent scoping as snake_case', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.tasks.getTasksByFilterPage({ query: 'p1', projectId: 'p', sectionId: 's', parentId: 't' });
      const params = calledUrl(mockFetch).searchParams;
      expect(params.get('project_id')).toBe('p');
      expect(params.get('section_id')).toBe('s');
      expect(params.get('parent_id')).toBe('t');
    });

    it('validates query', async () => {
      await expect(todoist.tasks.getTasksByFilterPage({ query: '' })).rejects.toThrow(
        'query is required to getTasksByFilterPage',
      );
      await expect(todoist.tasks.getTasksByFilterPage({ query: 'x'.repeat(1025) })).rejects.toThrow(
        'query must be at most 1024 characters',
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getTasksByFilter', () => {
    it('walks 3 cursor pages with the same params and max page size', async () => {
      mockFetch
        .mockResolvedValueOnce(
          okResponse({ results: [rawTask({ id: '1' }), rawTask({ id: '2' })], next_cursor: 'p2.x' }),
        )
        .mockResolvedValueOnce(okResponse({ results: [rawTask({ id: '3' })], next_cursor: 'p3.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawTask({ id: '4' })], next_cursor: null }));

      const tasks = await todoist.tasks.getTasksByFilter({ query: 'today | overdue' });

      expect(tasks.map((t) => t.id)).toEqual(['1', '2', '3', '4']);
      expect(mockFetch).toHaveBeenCalledTimes(3);
      const pages = [0, 1, 2].map((i) => Object.fromEntries(calledUrl(mockFetch, i).searchParams));
      expect(pages[0]).toEqual({ query: 'today | overdue', limit: '200' });
      expect(pages[1]).toEqual({ query: 'today | overdue', limit: '200', cursor: 'p2.x' });
      expect(pages[2]).toEqual({ query: 'today | overdue', limit: '200', cursor: 'p3.x' });
    });

    it('stops at limit results', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse({ results: [rawTask({ id: '1' }), rawTask({ id: '2' })], next_cursor: 'p2.x' }),
      );
      const tasks = await todoist.tasks.getTasksByFilter({ query: 'today', limit: 2 });
      expect(tasks.map((t) => t.id)).toEqual(['1', '2']);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('validates query before calling the API', async () => {
      await expect(todoist.tasks.getTasksByFilter({ query: '' })).rejects.toThrow(
        'query is required to getTasksByFilter',
      );
      await expect(todoist.tasks.getTasksByFilter({ query: 'x'.repeat(1025) })).rejects.toThrow(TodoistError);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('propagates errors from a later page', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawTask()], next_cursor: 'p2.x' }))
        .mockResolvedValueOnce(errorResponse(429, { error: 'Too many requests' }, { 'Retry-After': '15' }));

      await expect(todoist.tasks.getTasksByFilter({ query: 'today' })).rejects.toMatchObject({
        status: 429,
        retryAfter: 15,
      });
    });
  });

  describe('createTask', () => {
    it('sends a snake_case body and maps the response', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));

      const task = await todoist.tasks.createTask({
        content: 'Buy milk',
        projectId: 'p1',
        dueString: 'tomorrow',
        priority: 4,
        duration: 30,
        durationUnit: 'minute',
      });

      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        content: 'Buy milk',
        project_id: 'p1',
        due_string: 'tomorrow',
        priority: 4,
        duration: 30,
        duration_unit: 'minute',
      });
      expect(task).toEqual(expectedTask);
    });

    it('sends the deadline as deadline_date', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));
      await todoist.tasks.createTask({ content: 'File taxes', deadlineDate: '2025-02-20' });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        content: 'File taxes',
        deadline_date: '2025-02-20',
      });
    });

    it('omits only an undefined deadline', async () => {
      mockFetch.mockImplementation(async () => okResponse(rawTask()));
      await todoist.tasks.createTask({ content: 'File taxes', deadlineDate: undefined });
      await todoist.tasks.createTask({ content: 'File taxes', deadlineDate: '' });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ content: 'File taxes' });
      expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toEqual({ content: 'File taxes', deadline_date: '' });
    });

    it('requires content', async () => {
      await expect(todoist.tasks.createTask({ content: '' })).rejects.toThrow('content is required to createTask');
    });
  });

  describe('getTaskById', () => {
    it('calls the right URL', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));
      await todoist.tasks.getTaskById('abc');
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}tasks/abc`);
    });

    it('requires taskId', async () => {
      await expect(todoist.tasks.getTaskById('')).rejects.toThrow('taskId is required to getTaskById');
    });

    it('exposes 404 status', async () => {
      mockFetch.mockResolvedValue(
        errorResponse(404, { error: 'Task not found', error_tag: 'NOT_FOUND', http_code: 404 }),
      );
      await expect(todoist.tasks.getTaskById('nope')).rejects.toMatchObject({ status: 404, errorTag: 'NOT_FOUND' });
    });
  });

  describe('updateTask', () => {
    it('maps the response with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask({ content: 'Updated' })));
      const task = await todoist.tasks.updateTask({ taskId: 'abc', content: 'Updated' });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}tasks/abc`);
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ content: 'Updated' });
      expect(task).toEqual({ ...expectedTask, content: 'Updated' });
    });

    it('sends empty strings and arrays, and null to clear a field', async () => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));
      await todoist.tasks.updateTask({
        taskId: 'abc',
        content: undefined,
        description: '',
        labels: [],
        assigneeId: null,
        duration: null,
        durationUnit: null,
      });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        description: '',
        labels: [],
        assignee_id: null,
        duration: null,
        duration_unit: null,
      });
    });

    it.each([
      ['sets the deadline', '2025-02-20', { deadline_date: '2025-02-20' }],
      ['clears the deadline with null', null, { deadline_date: null }],
      ['keeps the deadline when it is undefined', undefined, {}],
    ])('%s', async (_name, deadlineDate, body) => {
      mockFetch.mockResolvedValue(okResponse(rawTask()));
      await todoist.tasks.updateTask({ taskId: 'abc', deadlineDate });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual(body);
    });

    it('requires taskId', async () => {
      await expect(todoist.tasks.updateTask({ taskId: '' })).rejects.toThrow('taskId is required to updateTask');
    });
  });

  describe('quickAddTask', () => {
    it('maps the response with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse({ ...rawTask(), note: null, reminder: null, meta: null }));
      const task = await todoist.tasks.quickAddTask({ text: 'Buy milk tomorrow p1' });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ text: 'Buy milk tomorrow p1' });
      expect(task).toEqual(expectedTask);
    });

    it('requires text', async () => {
      await expect(todoist.tasks.quickAddTask({ text: '' })).rejects.toThrow('text is required to quickAddTask');
    });
  });

  describe('reopenTask / closeTask / deleteTask / moveTask', () => {
    it('reopenTask handles 204 and resolves void', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.tasks.reopenTask('abc')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}tasks/abc/reopen`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
    });

    it('closeTask handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.tasks.closeTask('abc')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}tasks/abc/close`);
    });

    it('deleteTask handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.tasks.deleteTask('abc')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });

    it('moveTask sends snake_case body', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await todoist.tasks.moveTask({ taskId: 'abc', sectionId: 's1' });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ section_id: 's1' });
    });

    it('validate ids', async () => {
      await expect(todoist.tasks.reopenTask('')).rejects.toThrow('taskId is required to reopenTask');
      await expect(todoist.tasks.closeTask('')).rejects.toThrow('taskId is required to closeTask');
      await expect(todoist.tasks.deleteTask('')).rejects.toThrow('taskId is required to deleteTask');
      await expect(todoist.tasks.moveTask({ taskId: '' })).rejects.toThrow('taskId is required to moveTask');
    });
  });

  describe('getCompletedTasks / getCompletedTasksPage', () => {
    const period = { since: '2025-01-01T00:00:00Z', until: '2025-02-01T00:00:00Z' };
    const completed = (id: string) => rawTask({ id, checked: true, completed_at: '2025-01-15T00:00:00Z' });

    it('uses the by_completion_date endpoint and maps items', async () => {
      mockFetch.mockResolvedValue(okResponse({ items: [completed('t1')], next_cursor: null }));

      const result = await todoist.tasks.getCompletedTasks({ sortBy: 'completionDate', projectId: 'p1', ...period });

      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/tasks/completed/by_completion_date');
      expect(Object.fromEntries(url.searchParams)).toEqual({ ...period, project_id: 'p1', limit: '200' });
      expect(result).toEqual([
        {
          id: 't1',
          taskId: 't1',
          content: 'Buy milk',
          projectId: '6Jf8VQXxpwv56VQ7',
          sectionId: '3Ty8VQXxpwv28PK3',
          completedAt: '2025-01-15T00:00:00Z',
          userId: '2671355',
        },
      ]);
    });

    it('walks every page', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ items: [completed('t1')], next_cursor: 'c2' }))
        .mockResolvedValueOnce(okResponse({ items: [completed('t2')], next_cursor: null }));

      const result = await todoist.tasks.getCompletedTasks({ sortBy: 'dueDate', ...period });

      expect(result.map((t) => t.id)).toEqual(['t1', 't2']);
      expect(calledUrl(mockFetch, 1).pathname).toBe('/api/v1/tasks/completed/by_due_date');
      expect(calledUrl(mockFetch, 1).searchParams.get('cursor')).toBe('c2');
    });

    it('stops at limit and starts from cursor when given', async () => {
      mockFetch.mockResolvedValue(okResponse({ items: [completed('t1'), completed('t2')], next_cursor: 'c3' }));

      const result = await todoist.tasks.getCompletedTasks({
        sortBy: 'completionDate',
        ...period,
        cursor: 'c2',
        limit: 2,
      });

      expect(result).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('cursor')).toBe('c2');
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('2');
    });

    it('getCompletedTasksPage returns one page with its cursor', async () => {
      mockFetch.mockResolvedValue(okResponse({ items: [completed('t1')], next_cursor: 'c2' }));

      const page = await todoist.tasks.getCompletedTasksPage({ sortBy: 'completionDate', ...period, limit: 1 });

      expect(page.results.map((t) => t.taskId)).toEqual(['t1']);
      expect(page.nextCursor).toBe('c2');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('requires sortBy, since and until', async () => {
      await expect(todoist.tasks.getCompletedTasks({} as any)).rejects.toThrow(
        'sortBy is required to getCompletedTasks',
      );
      await expect(todoist.tasks.getCompletedTasks({ sortBy: 'completionDate', until: period.until })).rejects.toThrow(
        'since is required to getCompletedTasks',
      );
      await expect(
        todoist.tasks.getCompletedTasksPage({ sortBy: 'completionDate', since: period.since }),
      ).rejects.toThrow('until is required to getCompletedTasksPage');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
