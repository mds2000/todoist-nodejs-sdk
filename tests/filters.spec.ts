import { Todoist, TodoistError, type Filter } from '../index';
import { API, errorResponse, noContentResponse, okResponse, rawFilter } from './helpers';

const expectedFilter: Filter = {
  id: '4638878',
  name: 'Important',
  query: 'priority 1',
  description: '',
  color: 'lime_green',
  orderKey: 'a0',
  isDeleted: false,
  isFavorite: false,
  isFrozen: false,
};

describe('Todoist Filters', () => {
  const todoist = new Todoist({ apiKey: 'test-api-key' });
  const mockFetch = jest.fn();

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch;
  });

  const sent = (call: number) =>
    Object.fromEntries(
      [...(mockFetch.mock.calls[call][1].body as URLSearchParams)].map(([key, value]) => [
        key,
        key === 'sync_token' ? value : JSON.parse(value),
      ]),
    );

  /** Answers the full sync, with its command, and the incremental one that follows. */
  const answer = (full: unknown[], changes: unknown[] = [], status: unknown = 'ok') =>
    mockFetch
      .mockImplementationOnce(async (_url, { body }) => {
        const [command] = JSON.parse(body.get('commands') ?? '[]');
        return okResponse({
          sync_token: 'a+b/c=',
          full_sync: true,
          filters: full,
          ...(command && {
            sync_status: { [command.uuid]: status },
            temp_id_mapping: command.temp_id && status === 'ok' ? { [command.temp_id]: '4638878' } : {},
          }),
        });
      })
      .mockResolvedValueOnce(okResponse({ sync_token: 'next', full_sync: false, filters: changes }));

  const failure = { error: 'Filter not found test-api-key', error_tag: 'NOT_FOUND', error_code: 1, http_code: 404 };

  describe('getFilters', () => {
    it('reads everything, and then the latest changes', async () => {
      answer([rawFilter()]);
      await expect(todoist.filters.getFilters()).resolves.toEqual([expectedFilter]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      for (const [url, init] of mockFetch.mock.calls) {
        expect(url).toBe(`${API}sync`);
        expect(init.method).toBe('POST');
      }
      expect(sent(0)).toEqual({ sync_token: '*', resource_types: ['filters'] });
      expect(sent(1)).toEqual({ sync_token: 'a+b/c=', resource_types: ['filters'] });
    });

    it('applies the changes, leaves out deleted filters and sorts by order key as text', async () => {
      answer(
        [
          rawFilter({ id: 'none', order_key: null }),
          rawFilter({ id: 'b', order_key: 'a1' }),
          rawFilter({ id: 'deleted', order_key: 'a2' }),
          rawFilter({ id: 'upper', order_key: 'Zz' }),
        ],
        [
          rawFilter({ id: 'b', order_key: 'a3', name: 'renamed' }),
          rawFilter({ id: 'deleted', is_deleted: true }),
          rawFilter({ id: 'new', order_key: 'a2' }),
        ],
      );
      const filters = await todoist.filters.getFilters();
      expect(filters.map(({ id }) => id)).toEqual(['upper', 'new', 'b', 'none']);
      expect(filters[2]?.name).toBe('renamed');
    });

    it('returns an empty list when there are no filters', async () => {
      mockFetch.mockResolvedValue(okResponse({ sync_token: 'a', full_sync: true }));
      await expect(todoist.filters.getFilters()).resolves.toEqual([]);
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(401, { error: 'Unauthorized' }));
      await expect(todoist.filters.getFilters()).rejects.toMatchObject({ status: 401 });
    });
  });

  describe('createFilter', () => {
    it('sends every field in snake_case, including false and empty text, and returns the filter', async () => {
      answer([rawFilter({ id: 'other' }), rawFilter()]);
      const filter = await todoist.filters.createFilter({
        name: 'Important',
        query: 'priority 1 & #A+B',
        description: '',
        color: 'lime_green',
        isFavorite: false,
        orderKey: 'a0',
      });
      expect(filter).toEqual(expectedFilter);
      const { commands, ...rest } = sent(0);
      expect(rest).toEqual({ sync_token: '*', resource_types: ['filters'] });
      expect(commands).toEqual([
        {
          type: 'filter_add',
          uuid: expect.any(String),
          temp_id: expect.any(String),
          args: {
            name: 'Important',
            query: 'priority 1 & #A+B',
            description: '',
            color: 'lime_green',
            is_favorite: false,
            order_key: 'a0',
          },
        },
      ]);
      expect(sent(1)).not.toHaveProperty('commands');
    });

    it('finds the filter when only the incremental sync has it, and omits undefined fields', async () => {
      answer([], [rawFilter()]);
      const request = { name: 'Important', query: 'p1', color: undefined };
      await expect(todoist.filters.createFilter(request)).resolves.toEqual(expectedFilter);
      expect(sent(0).commands[0].args).toEqual({ name: 'Important', query: 'p1' });
    });

    it.each([
      [undefined, 'name'],
      [{ name: '', query: 'p1' }, 'name'],
      [{ name: 'a' }, 'query'],
      [{ name: 'a', query: '' }, 'query'],
    ])('rejects %j without a request', async (request, field) => {
      await expect(todoist.filters.createFilter(request as any)).rejects.toThrow(
        new TodoistError(`${field} is required to createFilter`),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('throws when Todoist does not return the new filter', async () => {
      answer([]);
      await expect(todoist.filters.createFilter({ name: 'a', query: 'p1' })).rejects.toThrow(
        'Todoist accepted createFilter but did not return the filter',
      );
    });
  });

  describe('updateFilter', () => {
    it('sends only the given fields and returns the latest values', async () => {
      answer([rawFilter({ is_favorite: true })], [rawFilter({ description: '' })]);
      const filter = await todoist.filters.updateFilter({ filterId: '4638878', description: '', isFavorite: false });
      expect(filter).toEqual(expectedFilter);
      expect(sent(0).commands).toEqual([
        {
          type: 'filter_update',
          uuid: expect.any(String),
          args: { id: '4638878', description: '', is_favorite: false },
        },
      ]);
    });

    it('requires filterId and at least one field', async () => {
      await expect(todoist.filters.updateFilter({ filterId: '', name: 'x' })).rejects.toThrow(
        'filterId is required to updateFilter',
      );
      for (const request of [{ filterId: '1' }, { filterId: '1', name: undefined }]) {
        await expect(todoist.filters.updateFilter(request)).rejects.toThrow(
          'name, query, description, color, isFavorite or orderKey is required to updateFilter',
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['createFilter', () => todoist.filters.createFilter({ name: 'a', query: 'p1' })],
    ['updateFilter', () => todoist.filters.updateFilter({ filterId: '1', name: 'a' })],
  ])('%s throws when the command fails, without a second request or the token', async (_name, call) => {
    answer([rawFilter()], [], failure);
    await expect(call()).rejects.toMatchObject({
      message: 'Todoist API error (404): Filter not found [REDACTED]',
      status: 404,
      errorTag: 'NOT_FOUND',
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws when the response does not mention the command', async () => {
    mockFetch.mockResolvedValue(okResponse({ sync_token: 'a', full_sync: true, filters: [rawFilter()] }));
    await expect(todoist.filters.updateFilter({ filterId: '4638878', name: 'a' })).rejects.toThrow(TodoistError);
  });

  describe('deleteFilter', () => {
    it('handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.filters.deleteFilter('4638878')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}filters/4638878`);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });

    it('requires filterId', async () => {
      await expect(todoist.filters.deleteFilter('')).rejects.toThrow('filterId is required to deleteFilter');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
