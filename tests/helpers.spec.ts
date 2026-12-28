import { Todoist, TodoistError, type AttachFileRequest, type ExportedTask } from '../index';
import {
  API,
  calledUrl,
  errorResponse,
  okResponse,
  rawComment,
  rawProject,
  rawSection,
  rawTask,
  rawUpload,
} from './helpers';

const FILE_URL = 'https://files.todoist.com/abc123/by/1234567/as/file.pdf';

describe('Todoist Helpers', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const requests = () => mockFetch.mock.calls.map(([url, { method }]) => `${method} ${new URL(url).pathname}`);
  const UPLOAD = 'POST /api/v1/uploads';
  const COMMENT = 'POST /api/v1/comments';
  const DELETE_UPLOAD = 'DELETE /api/v1/uploads';

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  describe('attachFile', () => {
    const file = Buffer.from('contents');
    const request: AttachFileRequest = { taskId: 'task-1', file, fileName: 'document.pdf' };

    it('uploads the file and attaches it to a comment of the task', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(okResponse(rawComment({ content: 'The agenda' })));

      const comment = await todoist.helpers.attachFile({
        ...request,
        fileType: 'application/pdf',
        content: 'The agenda',
        uidsToNotify: [1234567],
      });

      expect(requests()).toEqual([UPLOAD, COMMENT]);
      const form: FormData = mockFetch.mock.calls[0][1].body;
      expect([...form.keys()].sort()).toEqual(['file', 'file_name']);
      expect((form.get('file') as File).type).toBe('application/pdf');
      expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toEqual({
        task_id: 'task-1',
        content: 'The agenda',
        uids_to_notify: [1234567],
        attachment: rawUpload(),
      });
      expect(comment.content).toBe('The agenda');
    });

    it('uses the project in both requests, and the file name as the default content', async () => {
      mockFetch.mockResolvedValueOnce(okResponse(rawUpload())).mockResolvedValueOnce(okResponse(rawComment()));

      await todoist.helpers.attachFile({ projectId: 'project-1', file, fileName: 'document.pdf' });

      expect(mockFetch.mock.calls[0][1].body.get('project_id')).toBe('project-1');
      expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({
        project_id: 'project-1',
        content: 'document.pdf',
      });
    });

    it.each([
      ['no parent', { taskId: undefined }, 'exactly one of taskId or projectId is required to attachFile'],
      ['two parents', { projectId: 'p' }, 'exactly one of taskId or projectId is required to attachFile'],
      ['an empty content', { content: '' }, 'content must not be empty in attachFile'],
      ['no file', { file: undefined }, 'file is required to uploadFile'],
      ['no file name', { fileName: '' }, 'fileName is required to uploadFile'],
    ])('rejects %s before any request', async (_name, change, message) => {
      await expect(todoist.helpers.attachFile({ ...request, ...change } as any)).rejects.toThrow(
        new TodoistError(message),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('does not create the comment when the upload fails', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Too big' }));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 403 });
      expect(requests()).toEqual([UPLOAD]);
    });

    it('deletes the file when Todoist rejects the comment', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(errorResponse(404, { error: 'Task not found' }))
        .mockResolvedValueOnce(okResponse('ok'));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 404 });

      expect(requests()).toEqual([UPLOAD, COMMENT, DELETE_UPLOAD]);
      expect(calledUrl(mockFetch, 2).href.startsWith(`${API}uploads?`)).toBe(true);
      expect(calledUrl(mockFetch, 2).searchParams.get('file_url')).toBe(FILE_URL);
    });

    it('throws the error of the comment even when the file cannot be deleted', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(errorResponse(429, { error: 'Too many requests' }, { 'Retry-After': '30' }))
        .mockResolvedValueOnce(errorResponse(500, {}));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 429, retryAfter: 30 });
      expect(requests()).toEqual([UPLOAD, COMMENT, DELETE_UPLOAD]);
    });

    it.each([
      ['a 5xx', () => Promise.resolve(errorResponse(503, {}))],
      ['no response', () => Promise.reject(new Error('socket hang up'))],
    ])('keeps the file after %s, because the comment may exist', async (_name, respond) => {
      mockFetch.mockResolvedValueOnce(okResponse(rawUpload())).mockImplementationOnce(respond);

      await expect(todoist.helpers.attachFile(request)).rejects.toBeInstanceOf(TodoistError);
      expect(requests()).toEqual([UPLOAD, COMMENT]);
    });
  });

  describe('createTaskTree', () => {
    interface SentCommand {
      type: string;
      uuid: string;
      temp_id: string;
      args: Record<string, unknown>;
    }
    const FAILURE = { error: 'Invalid date', error_tag: 'INVALID_ARGUMENT_VALUE', http_code: 400 };

    const commands = (call: number): SentCommand[] => JSON.parse(mockFetch.mock.calls[call][1].body.get('commands'));

    /** Answers a sync request: every command works, except those whose content starts with `bad`. */
    const answer = (_url: string, { body }: { body: URLSearchParams }) => {
      const sent: SentCommand[] = JSON.parse(body.get('commands')!);
      const status = (content: unknown) => (String(content).startsWith('bad') ? FAILURE : 'ok');
      return Promise.resolve(
        okResponse({
          sync_status: Object.fromEntries(sent.map(({ uuid, args }) => [uuid, status(args.content)])),
          // Todoist also sends an ID for the commands that fail.
          temp_id_mapping: Object.fromEntries(sent.map(({ temp_id, args }) => [temp_id, `id of ${args.content}`])),
        }),
      );
    };

    it('creates the tree in order, with one request for each level', async () => {
      mockFetch.mockImplementation(answer);

      const result = await todoist.helpers.createTaskTree({
        projectId: 'project-1',
        sectionId: 'section-1',
        tasks: [
          { content: 'a', subtasks: [{ content: 'a1', subtasks: [{ content: 'a11' }] }, { content: 'a2' }] },
          { content: 'b', subtasks: [{ content: 'b1' }] },
        ],
      });

      expect(requests()).toEqual(Array(3).fill('POST /api/v1/sync'));
      const root = { project_id: 'project-1', section_id: 'section-1', auto_parse_labels: true };
      const child = (parent: string) => ({ parent_id: `id of ${parent}`, auto_parse_labels: true });
      expect([0, 1, 2].map((call) => commands(call).map(({ args }) => args))).toEqual([
        [
          { content: 'a', ...root },
          { content: 'b', ...root },
        ],
        [
          { content: 'a1', ...child('a') },
          { content: 'a2', ...child('a') },
          { content: 'b1', ...child('b') },
        ],
        [{ content: 'a11', ...child('a1') }],
      ]);
      const node = (content: string, subtasks: unknown[] = []) => ({ id: `id of ${content}`, content, subtasks });
      expect(result).toEqual({
        ok: true,
        tasks: [node('a', [node('a1', [node('a11')]), node('a2')]), node('b', [node('b1')])],
      });
    });

    it('sends every field of a task', async () => {
      mockFetch.mockImplementation(answer);

      await todoist.helpers.createTaskTree({
        parentId: 'task-1',
        tasks: [
          {
            content: 'a',
            description: 'd',
            labels: ['x'],
            priority: 4,
            dueString: 'mañana',
            dueLang: 'es',
            deadlineDate: '2030-01-31',
            assigneeId: '1234567',
            duration: 30,
            durationUnit: 'minute',
          },
        ],
      });

      expect(commands(0)[0]?.args).toEqual({
        content: 'a',
        description: 'd',
        labels: ['x'],
        priority: 4,
        due: { string: 'mañana', lang: 'es' },
        deadline: { date: '2030-01-31' },
        responsible_uid: '1234567',
        duration: { amount: 30, unit: 'minute' },
        auto_parse_labels: true,
        parent_id: 'task-1',
      });
    });

    it.each([
      [{ dueDate: '2030-01-31' }, { date: '2030-01-31' }],
      [{ dueDatetime: '2030-01-31T12:00:00Z' }, { date: '2030-01-31T12:00:00Z' }],
      [{ dueDatetime: '2030-01-31T12:00:00.000+02:00' }, { date: '2030-01-31T10:00:00Z' }],
      [{ dueDatetime: '2030-01-31T12:00:00' }, { date: '2030-01-31T12:00:00' }],
      [{ dueDatetime: 'not a date Z' }, { date: 'not a date Z' }],
    ])('sends %j as %j', async (due, expected) => {
      mockFetch.mockImplementation(answer);
      await todoist.helpers.createTaskTree({ tasks: [{ content: 'a', ...due }] });
      expect(commands(0)[0]?.args.due).toEqual(expected);
    });

    it('finds the project of the section when it is not given', async () => {
      mockFetch.mockResolvedValueOnce(okResponse(rawSection({ project_id: 'project-9' }))).mockImplementation(answer);

      await todoist.helpers.createTaskTree({ sectionId: 'section-1', tasks: [{ content: 'a' }] });

      expect(requests()).toEqual(['GET /api/v1/sections/section-1', 'POST /api/v1/sync']);
      expect(commands(1)[0]?.args).toMatchObject({ project_id: 'project-9', section_id: 'section-1' });
    });

    it('reports a failed task and its subtasks, and creates the others', async () => {
      mockFetch.mockImplementation(answer);

      const { ok, tasks } = await todoist.helpers.createTaskTree({
        tasks: [{ content: 'bad', subtasks: [{ content: 'b1', subtasks: [{ content: 'b11' }] }] }, { content: 'c' }],
      });

      expect(ok).toBe(false);
      // The subtasks are never sent: Todoist would create them without their parent.
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(commands(0).map(({ args }) => args.content)).toEqual(['bad', 'c']);
      expect(tasks[0]).toMatchObject({ id: null, error: { status: 400, errorTag: 'INVALID_ARGUMENT_VALUE' } });
      const orphan = { id: null, error: { message: 'Not created, because its parent task was not created' } };
      expect(tasks[0]?.subtasks[0]).toMatchObject(orphan);
      expect(tasks[0]?.subtasks[0]?.subtasks[0]).toMatchObject(orphan);
      expect(tasks[1]).toEqual({ id: 'id of c', content: 'c', subtasks: [] });
    });

    const many = (length: number) => Array.from({ length }, (_item, index) => ({ content: `s${index}` }));

    it('splits a level with more than 50 tasks', async () => {
      mockFetch.mockImplementation(answer);

      const { ok, tasks } = await todoist.helpers.createTaskTree({ tasks: [{ content: 'a', subtasks: many(70) }] });

      expect(ok).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect([0, 1, 2].map((call) => commands(call).length)).toEqual([1, 50, 20]);
      expect(tasks[0]?.subtasks.map(({ id }) => id)).toEqual(many(70).map(({ content }) => `id of ${content}`));
    });

    it('does not create subtasks when Todoist does not return the ID of the parent', async () => {
      mockFetch.mockImplementation(async (_url: string, { body }: { body: URLSearchParams }) =>
        okResponse({ sync_status: { [JSON.parse(body.get('commands')!)[0].uuid]: 'ok' } }),
      );

      const { ok, tasks } = await todoist.helpers.createTaskTree({
        tasks: [{ content: 'a', subtasks: [{ content: 'a1' }] }],
      });

      expect(ok).toBe(false);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(tasks[0]?.error?.message).toBe('Todoist did not return the ID of the task');
    });

    it('throws when the first request fails', async () => {
      mockFetch.mockResolvedValue(errorResponse(429, {}, { 'Retry-After': '30' }));
      await expect(todoist.helpers.createTaskTree({ tasks: many(70) })).rejects.toMatchObject({ retryAfter: 30 });
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('keeps the created IDs when a later request fails, and stops', async () => {
      mockFetch.mockImplementationOnce(answer).mockResolvedValueOnce(errorResponse(429, {}, { 'Retry-After': '30' }));

      const { ok, tasks } = await todoist.helpers.createTaskTree({ tasks: many(120) });

      expect(ok).toBe(false);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(tasks[49]).toMatchObject({ id: 'id of s49' });
      expect(tasks[50]).toMatchObject({ id: null, error: { status: 429, retryAfter: 30 } });
      expect(tasks[119]).toMatchObject({ id: null, error: { message: 'Not sent, because an earlier request failed' } });
    });

    it.each([
      ['no tasks', { tasks: [] }, 'tasks is required to createTaskTree'],
      ['no request', undefined, 'tasks is required to createTaskTree'],
      [
        'a subtask without content',
        { tasks: [{ content: 'a', subtasks: [{ content: '' }] }] },
        'content is required in every task to createTaskTree',
      ],
      [
        'two due dates',
        { tasks: [{ content: 'a', dueString: 'today', dueDate: '2030-01-31' }] },
        'Only one of dueString, dueDate or dueDatetime is allowed in each task to createTaskTree',
      ],
      [
        'a duration without its unit',
        { tasks: [{ content: 'a', duration: 30 }] },
        'duration and durationUnit must be set together in each task to createTaskTree',
      ],
      ['an empty ID', { projectId: '', tasks: [{ content: 'a' }] }, 'projectId must not be empty in createTaskTree'],
    ])('rejects %s before any request', async (_name, request, message) => {
      await expect(todoist.helpers.createTaskTree(request as any)).rejects.toThrow(new TodoistError(message));
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('exportProject', () => {
    const task = (id: string, overrides = {}) =>
      rawTask({ id, content: id, project_id: 'p1', section_id: null, parent_id: null, ...overrides });
    const note = (id: string, overrides = {}) =>
      rawComment({ id, content: id, item_id: null, project_id: null, posted_at: '2025-01-15T10:30:00Z', ...overrides });

    /** Answers each endpoint. `syncs` are the answers of `/sync`, in order. */
    const respond = (tasks: object[], syncs: object[] = []) => {
      const pending = [...syncs];
      mockFetch.mockImplementation(async (url: string) => {
        const { pathname } = new URL(url);
        if (pathname.endsWith('/projects/p1')) return okResponse(rawProject({ id: 'p1' }));
        if (pathname.endsWith('/sections')) {
          return okResponse({
            results: ['s1', 's2'].map((id) => rawSection({ id, project_id: 'p1' })),
            next_cursor: null,
          });
        }
        if (pathname.endsWith('/tasks')) return okResponse({ results: tasks, next_cursor: null });
        return okResponse(pending.shift());
      });
    };

    it('returns the sections, and the tasks as a tree, in order', async () => {
      respond([
        task('b', { section_id: 's1' }),
        // A subtask can come before its parent.
        task('a11', { parent_id: 'a1' }),
        task('a'),
        task('a2', { parent_id: 'a' }),
        task('a1', { parent_id: 'a' }),
        task('b1', { section_id: 's1', parent_id: 'b' }),
        task('c'),
      ]);

      const result = await todoist.helpers.exportProject({ projectId: 'p1' });

      const shape = (list: ExportedTask[]): unknown[] => list.map(({ id, subtasks }) => [id, shape(subtasks)]);
      expect(shape(result.tasks)).toEqual([
        [
          'a',
          [
            ['a2', []],
            ['a1', [['a11', []]]],
          ],
        ],
        ['c', []],
      ]);
      expect(result.sections.map(({ id, tasks }) => [id, shape(tasks)])).toEqual([
        ['s1', [['b', [['b1', []]]]]],
        ['s2', []],
      ]);
      expect(result.project.id).toBe('p1');
      expect(result).not.toHaveProperty('comments');
      expect(result.tasks[0]).not.toHaveProperty('comments');
      expect(requests().sort()).toEqual(['GET /api/v1/projects/p1', 'GET /api/v1/sections', 'GET /api/v1/tasks']);
      for (const call of [1, 2]) expect(calledUrl(mockFetch, call).searchParams.get('project_id')).toBe('p1');
    });

    it('keeps a task whose parent or section is missing', async () => {
      respond([task('x', { parent_id: 'gone', section_id: 's2' }), task('y', { section_id: 'gone' })]);

      const { sections, tasks } = await todoist.helpers.exportProject({ projectId: 'p1' });

      expect(sections[1]?.tasks.map(({ id }) => id)).toEqual(['x']);
      expect(tasks.map(({ id }) => id)).toEqual(['y']);
    });

    it('adds the comments, with the latest changes and without those of other projects', async () => {
      respond(
        [task('a'), task('b')],
        [
          {
            sync_token: 'token-1',
            full_sync: true,
            notes: [
              note('new', { item_id: 'a', posted_at: '2025-02-01T00:00:00Z' }),
              note('old', { item_id: 'a', posted_at: '2025-01-01T00:00:00Z' }),
              note('deleted', { item_id: 'a' }),
              note('other', { item_id: 'z' }),
            ],
            project_notes: [note('mine', { project_id: 'p1' }), note('not mine', { project_id: 'p2' })],
          },
          {
            sync_token: 'token-2',
            full_sync: false,
            notes: [
              note('old', { item_id: 'a', posted_at: '2025-01-01T00:00:00Z', content: 'edited' }),
              note('deleted', { item_id: 'a', is_deleted: true }),
            ],
          },
        ],
      );

      const result = await todoist.helpers.exportProject({ projectId: 'p1', includeComments: true });

      expect(result.tasks[0]?.comments?.map(({ content }) => content)).toEqual(['edited', 'new']);
      expect(result.tasks[1]?.comments).toEqual([]);
      expect(result.comments?.map(({ id }) => id)).toEqual(['mine']);
      const syncs = mockFetch.mock.calls.slice(3).map(([, { body }]) => Object.fromEntries(body));
      expect(syncs).toEqual([
        { sync_token: '*', resource_types: '["notes"]' },
        { sync_token: 'token-1', resource_types: '["notes"]' },
      ]);
    });

    it('throws when a request fails, without reading the comments', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'Project not found' }));

      await expect(todoist.helpers.exportProject({ projectId: 'p1', includeComments: true })).rejects.toMatchObject({
        status: 404,
      });
      expect(requests()).not.toContain('POST /api/v1/sync');
    });

    it.each([undefined, {}, { projectId: '' }])('requires a projectId: %j', async (request) => {
      await expect(todoist.helpers.exportProject(request as any)).rejects.toThrow(
        new TodoistError('projectId is required to exportProject'),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getAttachments', () => {
    const note = (id: string, overrides = {}) =>
      rawComment({
        id,
        item_id: null,
        project_id: null,
        file_attachment: { file_url: `${FILE_URL}?${id}` },
        ...overrides,
      });

    const respond = (tasks: string[], notes: object[] = [], project_notes: object[] = []) => {
      mockFetch.mockImplementation(async (url: string, { body }: { body?: URLSearchParams }) => {
        const { pathname } = new URL(url);
        if (pathname.endsWith('/comments')) return okResponse({ results: notes, next_cursor: null });
        if (pathname.endsWith('/tasks')) {
          return okResponse({ results: tasks.map((id) => rawTask({ id })), next_cursor: null });
        }
        const isFull = body?.get('sync_token') === '*';
        return okResponse({ sync_token: 't', full_sync: isFull, ...(isFull ? { notes, project_notes } : {}) });
      });
    };

    it('returns the files of a task, oldest first, without comments that have no file', async () => {
      respond(
        [],
        [
          rawComment({ id: 'new', posted_at: '2025-02-01T00:00:00Z', file_attachment: { file_url: FILE_URL } }),
          rawComment({ id: 'text' }),
          rawComment({ id: 'link', file_attachment: { resource_type: 'website' } }),
          rawComment({ id: 'old', posted_at: '2025-01-01T00:00:00Z', file_attachment: { file_url: FILE_URL } }),
        ],
      );

      const result = await todoist.helpers.getAttachments({ taskId: 't1' });

      expect(requests()).toEqual(['GET /api/v1/comments']);
      expect(calledUrl(mockFetch).searchParams.get('task_id')).toBe('t1');
      expect(result.map(({ commentId }) => commentId)).toEqual(['old', 'new']);
      expect(result[0]).toMatchObject({
        attachment: { fileUrl: FILE_URL },
        taskId: 't1',
        projectId: null,
        postedAt: '2025-01-01T00:00:00Z',
      });
    });

    const NOTES = [note('a', { item_id: 't1' }), note('b', { item_id: 'other' }), note('c', { item_id: 't2' })];
    const PROJECT_NOTES = [note('d', { project_id: 'p1' }), note('e', { project_id: 'p2' })];

    it.each([
      [{ projectId: 'p1' }, 'project_id', ['a', 'c', 'd']],
      [{ sectionId: 's1' }, 'section_id', ['a', 'c']],
    ] as const)('returns only the files of %j', async (request, param, expected) => {
      respond(['t1', 't2'], NOTES, PROJECT_NOTES);

      const result = await todoist.helpers.getAttachments(request);

      expect(requests()).toEqual(['GET /api/v1/tasks', 'POST /api/v1/sync', 'POST /api/v1/sync']);
      expect(calledUrl(mockFetch).searchParams.get(param)).toBe(Object.values(request)[0]);
      expect(result.map(({ commentId }) => commentId)).toEqual(expected);
    });

    it('does not sync for a section without tasks', async () => {
      respond([], NOTES, PROJECT_NOTES);
      await expect(todoist.helpers.getAttachments({ sectionId: 's1' })).resolves.toEqual([]);
      expect(requests()).toEqual(['GET /api/v1/tasks']);
    });

    it.each([undefined, {}, { taskId: '' }, { taskId: null }, { taskId: 't', projectId: 'p' }])(
      'requires exactly one parent: %j',
      async (request) => {
        await expect(todoist.helpers.getAttachments(request as any)).rejects.toThrow(
          new TodoistError('exactly one of taskId, sectionId or projectId is required to getAttachments'),
        );
        expect(mockFetch).not.toHaveBeenCalled();
      },
    );
  });

  describe('downloadAttachment', () => {
    const CDN = 'https://cdn.example.com/file?signature=1';
    const redirect = (location: string, status = 302) =>
      new Response(null, { status, headers: { Location: location } });
    const download = (fileUrl: string) => todoist.helpers.downloadAttachment({ fileUrl });
    /** URL of each request, and the token it carried. */
    const sent = () => mockFetch.mock.calls.map(([url, { headers }]) => [url, headers.Authorization]);

    it('sends the token to Todoist, but not to the host that serves the file', async () => {
      mockFetch
        .mockResolvedValueOnce(redirect(CDN))
        .mockResolvedValueOnce(new Response('hola', { headers: { 'Content-Type': 'text/plain' } }));

      const file = await download(FILE_URL);

      expect(await file.text()).toBe('hola');
      expect(file.type).toBe('text/plain');
      expect(sent()).toEqual([
        [FILE_URL, 'Bearer test-api-key'],
        [CDN, undefined],
      ]);
      expect(mockFetch.mock.calls.every(([, { redirect }]) => redirect === 'manual')).toBe(true);
    });

    it.each([
      'https://example.com/file.pdf',
      'http://files.todoist.com/file.pdf',
      'https://files.todoist.com:8443/file.pdf',
      'https://files.todoist.com.example.com/file.pdf',
      'https://files.todoist.com@example.com/file.pdf',
      'https://api.todoist.com/file.pdf',
    ])('does not send the token to %s', async (url) => {
      mockFetch.mockResolvedValueOnce(new Response('x'));
      await download(url);
      expect(mockFetch.mock.calls[0][1].headers).toEqual({});
    });

    it('follows a relative redirect', async () => {
      mockFetch.mockResolvedValueOnce(redirect('/b')).mockResolvedValueOnce(new Response('x'));
      await download('https://example.com/a');
      expect(sent()[1]).toEqual(['https://example.com/b', undefined]);
    });

    it('throws instead of returning the login page', async () => {
      mockFetch.mockResolvedValueOnce(redirect('https://app.todoist.com/auth/login'));
      await expect(download(FILE_URL)).rejects.toThrow(
        new TodoistError('Could not download the file: Todoist asked to log in. Check the API token'),
      );
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('throws with the status when the server rejects the download', async () => {
      mockFetch.mockResolvedValueOnce(new Response('no', { status: 429, headers: { 'Retry-After': '30' } }));
      await expect(download(FILE_URL)).rejects.toMatchObject({
        name: 'TodoistError',
        message: 'Could not download the file: HTTP 429',
        status: 429,
        retryAfter: 30,
      });
    });

    it('stops after 5 redirects', async () => {
      mockFetch.mockImplementation(async () => redirect(CDN));
      await expect(download(FILE_URL)).rejects.toThrow('Could not download the file: too many redirects');
      expect(mockFetch).toHaveBeenCalledTimes(6);
    });

    it('redacts the token from network errors, also while reading the file', async () => {
      const broken = new Response('x');
      jest.spyOn(broken, 'blob').mockRejectedValue(new Error('lost test-api-key'));
      mockFetch.mockRejectedValueOnce(new Error('failed test-api-key')).mockResolvedValueOnce(broken);

      const message = 'Could not download the file: network error:';
      await expect(download(FILE_URL)).rejects.toThrow(new TodoistError(`${message} failed [REDACTED]`));
      await expect(download(FILE_URL)).rejects.toThrow(new TodoistError(`${message} lost [REDACTED]`));
    });

    it.each(['not a url', 'file:///etc/passwd', 'data:text/plain,x'])('rejects the URL %s', async (url) => {
      await expect(download(url)).rejects.toThrow('Could not download the file: its URL is not valid');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('rejects a redirect to something that is not a web page', async () => {
      mockFetch.mockResolvedValueOnce(redirect('file:///etc/passwd'));
      await expect(download(FILE_URL)).rejects.toThrow('Could not download the file: its URL is not valid');
    });

    it.each([undefined, {}, { fileUrl: null }])('requires a fileUrl: %j', async (attachment) => {
      await expect(todoist.helpers.downloadAttachment(attachment as any)).rejects.toThrow(
        new TodoistError('attachment.fileUrl is required to downloadAttachment'),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
