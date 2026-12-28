import { Todoist, TodoistError, type SyncCommand, type SyncResourceType } from '../index';
import {
  API,
  errorResponse,
  okResponse,
  rawComment,
  rawFilter,
  rawLabel,
  rawProject,
  rawReminder,
  rawSection,
  rawTask,
  rawUser,
} from './helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('sync', () => {
  const mockFetch = jest.fn();
  const todoist = new Todoist({ apiKey: 'test-api-key' });

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch;
  });

  const sentForm = (): URLSearchParams => mockFetch.mock.calls[0][1].body;
  const sentCommands = () => JSON.parse(sentForm().get('commands')!);
  /** Answers every command with what `status` returns for its position. */
  const answerCommands = (status: (index: number) => unknown, extra: Record<string, unknown> = {}) =>
    mockFetch.mockImplementation(async (_url, { body }) => {
      const commands: { uuid: string }[] = JSON.parse(body.get('commands'));
      return okResponse({
        sync_status: Object.fromEntries(commands.map(({ uuid }, index) => [uuid, status(index)])),
        temp_id_mapping: {},
        sync_token: 'token',
        full_sync: true,
        ...extra,
      });
    });

  describe('read', () => {
    it('asks for everything as a form when there is no token', async () => {
      mockFetch.mockResolvedValue(okResponse({ sync_token: 'next', full_sync: true }));

      await todoist.sync.read({ resourceTypes: ['tasks', 'comments', 'projects'] });

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe(`${API}sync`);
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual({ Authorization: 'Bearer test-api-key' });
      expect(new Request(url, init).headers.get('Content-Type')).toMatch('application/x-www-form-urlencoded');
      expect(Object.fromEntries(sentForm())).toEqual({
        sync_token: '*',
        resource_types: '["items","notes","projects"]',
      });
    });

    it('sends the token of the previous result', async () => {
      mockFetch.mockResolvedValue(okResponse({ sync_token: 'next', full_sync: false }));

      const result = await todoist.sync.read({ resourceTypes: ['tasks'], syncToken: 'a+b/c=' });

      expect(sentForm().get('sync_token')).toBe('a+b/c=');
      expect(result).toEqual({
        syncToken: 'next',
        fullSync: false,
        tasks: [],
        projects: [],
        sections: [],
        labels: [],
        comments: [],
        reminders: [],
        filters: [],
        user: null,
      });
    });

    it('maps every resource with the types of the other methods', async () => {
      const task = rawTask({ is_deleted: true });
      mockFetch.mockResolvedValue(
        okResponse({
          sync_token: 'next',
          full_sync: false,
          items: [task],
          projects: [rawProject()],
          sections: [rawSection({ is_archived: true })],
          labels: [rawLabel({ is_deleted: true, item_order: 1 })],
          notes: [rawComment({ id: 'c1', item_id: 't1' })],
          project_notes: [rawComment({ id: 'c2', project_id: 'p1' })],
          reminders: [rawReminder()],
          filters: [rawFilter({ is_favorite: true })],
          user: rawUser(),
        }),
      );
      const result = await todoist.sync.read({ resourceTypes: ['tasks', 'user'] });

      mockFetch.mockResolvedValue(okResponse(task));
      expect(result.tasks).toEqual([await todoist.tasks.getTaskById(task.id)]);
      expect(result.tasks[0]?.isDeleted).toBe(true);
      expect(result.projects[0]?.name).toBe('Inbox');
      expect(result.sections[0]?.isArchived).toBe(true);
      expect(result.labels).toEqual([
        { id: '2156154810', name: 'work', color: 'berry_red', orderKey: 'a0', isFavorite: true, isDeleted: true },
      ]);
      expect(result.comments.map(({ id, taskId, projectId }) => ({ id, taskId, projectId }))).toEqual([
        { id: 'c1', taskId: 't1', projectId: null },
        { id: 'c2', taskId: null, projectId: 'p1' },
      ]);
      expect(result.reminders[0]?.taskId).toBe('6XGgmFVcrG5RRjVr');
      expect(result.filters).toEqual([
        {
          id: '4638878',
          name: 'Important',
          query: 'priority 1',
          description: '',
          color: 'lime_green',
          orderKey: 'a0',
          isDeleted: false,
          isFavorite: true,
          isFrozen: false,
        },
      ]);
      expect(result.user?.email).toBe('user@example.com');
    });

    it('leaves out credentials and resources that the SDK does not know', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ sync_token: 'next', full_sync: true, user: rawUser(), user_settings: { secret: 'fake-token' } }),
      );
      const result = await todoist.sync.read({ resourceTypes: ['user'] });
      expect(JSON.stringify(result)).not.toContain('fake-token');
    });

    it.each([
      ['no request', undefined, 'resourceTypes is required to read'],
      ['no types', { resourceTypes: [] }, 'resourceTypes is required to read'],
      ['an API name', { resourceTypes: ['items'] }, 'Unknown resource type in read: items'],
      ['an inherited name', { resourceTypes: ['toString'] }, 'Unknown resource type in read: toString'],
      ['an empty token', { resourceTypes: ['tasks'], syncToken: '' }, 'syncToken must not be empty in read'],
    ])('rejects %s without a request', async (_name, request, message) => {
      await expect(todoist.sync.read(request as { resourceTypes: SyncResourceType[] })).rejects.toThrow(
        new TodoistError(message),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('write', () => {
    it('sends commands in order, in snake_case, and returns the real IDs', async () => {
      answerCommands(() => 'ok', { temp_id_mapping: { p1: '6X6HrhXfQ9857XVG' } });

      const result = await todoist.sync.write([
        { type: 'project_add', tempId: 'p1', args: { name: 'Moving', isFavorite: false } },
        { type: 'item_add', uuid: 'my-uuid', args: { content: 'Pack & go + 100%', projectId: 'p1', dayOrder: 0 } },
      ]);

      expect(mockFetch.mock.calls[0][0]).toBe(`${API}sync`);
      expect([...sentForm().keys()]).toEqual(['commands']);
      expect(sentCommands()).toEqual([
        {
          type: 'project_add',
          uuid: expect.stringMatching(UUID),
          temp_id: 'p1',
          args: { name: 'Moving', is_favorite: false },
        },
        {
          type: 'item_add',
          uuid: 'my-uuid',
          temp_id: expect.stringMatching(UUID),
          args: { content: 'Pack & go + 100%', project_id: 'p1', day_order: 0 },
        },
      ]);
      expect(result).toEqual({
        ok: true,
        results: [
          { uuid: expect.stringMatching(UUID), type: 'project_add', ok: true },
          { uuid: 'my-uuid', type: 'item_add', ok: true },
        ],
        tempIdMapping: { p1: '6X6HrhXfQ9857XVG' },
      });
    });

    it('generates a temporary ID only for commands that create something, and leaves it out of the result', async () => {
      mockFetch.mockImplementation(async (_url, { body }) => {
        const commands: { uuid: string; temp_id?: string }[] = JSON.parse(body.get('commands'));
        return okResponse({
          sync_status: Object.fromEntries(commands.map(({ uuid }) => [uuid, 'ok'])),
          temp_id_mapping: Object.fromEntries(commands.flatMap(({ temp_id }) => (temp_id ? [[temp_id, 'real']] : []))),
        });
      });
      const result = await todoist.sync.write([
        { type: 'label_add', args: { name: 'a' } },
        { type: 'reminder_add', args: { itemId: 't1', type: 'relative', minuteOffset: 30 } },
        { type: 'label_add', tempId: 'mine', args: { name: 'b' } },
        { type: 'item_close', args: { id: 't1' } },
      ]);
      const tempIds = sentCommands().map((command: { temp_id?: string }) => command.temp_id);
      expect(tempIds).toEqual([expect.stringMatching(UUID), expect.stringMatching(UUID), 'mine', undefined]);
      expect(tempIds[0]).not.toBe(tempIds[1]);
      expect(result.tempIdMapping).toEqual({ mine: 'real' });
    });

    it('leaves out the ID that Todoist sends for a command that failed', async () => {
      mockFetch.mockImplementation(async (_url: string, { body }: { body: URLSearchParams }) => {
        const [good, bad] = JSON.parse(body.get('commands')!);
        return okResponse({
          sync_status: { [good.uuid]: 'ok', [bad.uuid]: { error: 'Invalid date', http_code: 400 } },
          temp_id_mapping: { good: 'real', bad: 'never created' },
        });
      });

      const result = await todoist.sync.write([
        { type: 'item_add', tempId: 'good', args: { content: 'a' } },
        { type: 'item_add', tempId: 'bad', args: { content: 'b', due: { date: 'x' } } },
      ]);

      expect(result.tempIdMapping).toEqual({ good: 'real' });
    });

    it('converts due dates and attachments, and keeps null and empty values', async () => {
      answerCommands(() => 'ok');
      await todoist.sync.write([
        {
          type: 'item_update',
          args: {
            id: 't1',
            due: { string: 'every day', isRecurring: true },
            duration: null,
            labels: [],
            description: '',
          },
        },
        { type: 'item_update', args: { id: 't2', due: null, deadline: { date: '2027-01-01' }, priority: undefined } },
        { type: 'note_add', args: { itemId: 't1', content: 'x', fileAttachment: { fileName: 'a', fileUrl: 'u' } } },
      ]);
      expect(sentCommands().map((command: { args: unknown }) => command.args)).toEqual([
        { id: 't1', due: { string: 'every day', is_recurring: true }, duration: null, labels: [], description: '' },
        { id: 't2', due: null, deadline: { date: '2027-01-01' } },
        { item_id: 't1', content: 'x', file_attachment: { file_name: 'a', file_url: 'u' } },
      ]);
    });

    it('accepts other commands, without changing the IDs used as keys', async () => {
      answerCommands(() => 'ok');
      await todoist.sync.write([
        { type: 'item_update_day_orders', args: { idsToOrders: { '6X7rM8997g3RQmvh': 1 } } },
        { type: 'label_rename', args: { name_old: 'a', nameNew: 'b' } },
      ]);
      expect(sentCommands().map((command: { args: unknown }) => command.args)).toEqual([
        { ids_to_orders: { '6X7rM8997g3RQmvh': 1 } },
        { name_old: 'a', name_new: 'b' },
      ]);
    });

    it('returns the error of a failed command instead of throwing', async () => {
      const failure = {
        error: 'Invalid token test-api-key',
        error_tag: 'INVALID_ARGUMENT_VALUE',
        error_code: 20,
        http_code: 400,
        error_extra: { argument: 'file_url', retry_after: 3 },
      };
      answerCommands((index) => (index === 1 ? failure : 'ok'));

      const { ok, results } = await todoist.sync.write([
        { type: 'item_close', args: { id: 't1' } },
        { type: 'item_close', args: { id: 't2' } },
        { type: 'item_close', args: { id: 't3' } },
      ]);

      expect(ok).toBe(false);
      expect(results.map((result) => result.ok)).toEqual([true, false, true]);
      const error = results[1]?.error;
      expect(error).toBeInstanceOf(TodoistError);
      expect(error).toMatchObject({
        message: 'Todoist API error (400): Invalid token [REDACTED] (file_url)',
        status: 400,
        retryAfter: 3,
        errorTag: 'INVALID_ARGUMENT_VALUE',
        errorCode: 20,
        cause: { ...failure, error: 'Invalid token [REDACTED]' },
      });
    });

    it('reports a command that the response does not mention as failed', async () => {
      mockFetch.mockResolvedValue(okResponse({ sync_status: {} }));
      const result = await todoist.sync.write([{ type: 'item_close', args: { id: 't1' } }]);
      expect(result).toMatchObject({ ok: false, results: [{ ok: false }], tempIdMapping: {} });
      expect(result.results[0]?.error).toBeInstanceOf(TodoistError);
    });

    it('accepts a command that runs in the background', async () => {
      answerCommands(() => ({ operation: { id: '1', status: 'ONGOING', error: null } }));
      const args = { projectId: 'p1', useLro: true };
      expect((await todoist.sync.write([{ type: 'project_move_to_personal', args }])).ok).toBe(true);
    });

    it('throws when the whole request fails', async () => {
      mockFetch.mockResolvedValue(errorResponse(429, { error: 'Too many requests' }, { 'Retry-After': '7' }));
      await expect(todoist.sync.write([{ type: 'item_close', args: { id: 't1' } }])).rejects.toMatchObject({
        status: 429,
        retryAfter: 7,
      });
    });

    it('creates different UUIDs where there is no global crypto (Node.js 18)', async () => {
      const crypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
      Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
      try {
        answerCommands(() => 'ok');
        const close = { type: 'item_close' as const, args: { id: 't1' } };
        const { results } = await todoist.sync.write(Array.from({ length: 100 }, () => close));
        expect(new Set(results.map(({ uuid }) => uuid)).size).toBe(100);
        for (const { uuid } of results) expect(uuid).toMatch(UUID);
      } finally {
        Object.defineProperty(globalThis, 'crypto', crypto);
      }
    });

    const close = (uuid?: string): SyncCommand => ({ type: 'item_close', args: { id: 't1' }, uuid });
    it.each([
      ['nothing', undefined, 'commands is required to write'],
      ['an empty list', [], 'commands is required to write'],
      ['101 commands', Array.from({ length: 101 }, () => close()), 'commands must be at most 100 in write'],
      ['a command without a type', [close(), { args: {} }], 'type is required in every command to write'],
      ['repeated UUIDs', [close('a'), close('a')], 'Every command to write needs a different uuid'],
    ])('rejects %s without a request', async (_name, commands, message) => {
      await expect(todoist.sync.write(commands as SyncCommand[])).rejects.toThrow(new TodoistError(message));
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('checks the arguments of known commands at compile time', () => {
      const typeOnly = (ids: string[], known: SyncCommand[], any: SyncCommand<string>[]) => {
        const { write } = todoist.sync;
        write(known);
        write(any);
        write([...known, { type: 'label_rename', args: { nameOld: 'a', nameNew: 'b' } }]);
        write(ids.map((id) => ({ type: 'item_close' as const, args: { id } })));

        // @ts-expect-error `content` is required.
        write([{ type: 'item_add', args: {} }]);
        // @ts-expect-error A task moves to a single place.
        write([{ type: 'item_move', args: { id: 'a', projectId: 'b', sectionId: 'c' } }]);
        // @ts-expect-error A misspelled argument.
        write([{ type: 'filter_add', args: { name: 'a', query: 'b', colour: 'red' } }]);
        write([
          { type: 'other', args: { a: 1 } },
          // @ts-expect-error `priority` is a number, also next to a command that is not typed.
          { type: 'item_update', args: { id: 'a', priority: '1' } },
        ]);
      };
      expect(typeOnly).toBeDefined();
    });
  });
});
