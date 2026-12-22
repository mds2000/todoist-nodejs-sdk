import { Label, Todoist, TodoistError } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawLabel } from './helpers';

const expectedLabel: Label = {
  id: '2156154810',
  name: 'work',
  color: 'berry_red',
  orderKey: 'a0',
  isFavorite: true,
};

describe('Todoist Labels', () => {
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

  describe('getLabelsPage', () => {
    it('sends cursor/limit and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawLabel()], next_cursor: 'n.c' }));
      const page = await todoist.labels.getLabelsPage({ cursor: 'a.b', limit: 3 });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/labels');
      expect(Object.fromEntries(url.searchParams)).toEqual({ cursor: 'a.b', limit: '3' });
      expect(page).toEqual({ results: [expectedLabel], nextCursor: 'n.c' });
    });

    it('keeps a null order_key as null', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ results: [rawLabel({ order_key: null, is_favorite: false })], next_cursor: null }),
      );
      const page = await todoist.labels.getLabelsPage();
      expect(page.results[0]).toEqual({ ...expectedLabel, orderKey: null, isFavorite: false });
      expect(page.nextCursor).toBeNull();
    });
  });

  describe('getLabels', () => {
    it('returns Label[] walking every page with the max page size', async () => {
      mockFetch
        .mockResolvedValueOnce(
          okResponse({ results: [rawLabel({ id: '1' }), rawLabel({ id: '2' })], next_cursor: 'c2.x' }),
        )
        .mockResolvedValueOnce(okResponse({ results: [rawLabel({ id: '3' })], next_cursor: null }));

      const labels = await todoist.labels.getLabels();

      expect(labels.map((l) => l.id)).toEqual(['1', '2', '3']);
      expect(Object.fromEntries(calledUrl(mockFetch, 0).searchParams)).toEqual({ limit: '200' });
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({ limit: '200', cursor: 'c2.x' });
    });
  });

  describe('searchLabelsPage', () => {
    it('sends the query and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawLabel()], next_cursor: 'n.c' }));
      const page = await todoist.labels.searchLabelsPage({ query: 'Q* 2026', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(url.pathname).toBe('/api/v1/labels/search');
      expect(Object.fromEntries(url.searchParams)).toEqual({ query: 'Q* 2026', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({ results: [expectedLabel], nextCursor: 'n.c' });
    });

    it('sends wildcards, escapes and reserved characters unchanged', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      const query = 'A&B * 5\\* \\\\ #1+ñ';
      await expect(todoist.labels.searchLabelsPage({ query })).resolves.toEqual({ results: [], nextCursor: null });
      expect(Object.fromEntries(calledUrl(mockFetch).searchParams)).toEqual({ query });
    });
  });

  describe('searchLabels', () => {
    it('walks every page keeping the filters', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawLabel({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawLabel({ id: '2' })], next_cursor: null }));
      const labels = await todoist.labels.searchLabels({ query: 'a' });
      expect(labels.map(({ id }) => id)).toEqual(['1', '2']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(Object.fromEntries(calledUrl(mockFetch, 0).searchParams)).toEqual({ query: 'a', limit: '200' });
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        query: 'a',
        cursor: 'c2.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ results: [rawLabel({ id: '1' }), rawLabel({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.labels.searchLabels({ query: 'a', limit: 1 })).resolves.toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });

    it.each(['searchLabels', 'searchLabelsPage'] as const)('%s accepts at most 1024 characters', async (method) => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.labels[method]({ query: 'a'.repeat(1024) });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      await expect(todoist.labels[method]({ query: 'a'.repeat(1025) })).rejects.toThrow(
        'query must be at most 1024 characters',
      );
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it.each(['searchLabels', 'searchLabelsPage'] as const)('%s requires query', async (method) => {
      for (const request of [undefined, {}, { query: '' }, { query: null }]) {
        await expect(todoist.labels[method](request as any)).rejects.toThrow(
          new TodoistError(`query is required to ${method}`),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status of API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(400, { error: 'Bad Request' }));
      await expect(todoist.labels.searchLabels({ query: 'a' })).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('getLabelById', () => {
    it('gets and maps one label', async () => {
      mockFetch.mockResolvedValue(okResponse(rawLabel()));
      await expect(todoist.labels.getLabelById('2156154810')).resolves.toEqual(expectedLabel);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels/2156154810`);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
    });

    it('requires labelId', async () => {
      await expect(todoist.labels.getLabelById('')).rejects.toThrow('labelId is required to getLabelById');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'Label not found' }));
      await expect(todoist.labels.getLabelById('1')).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('createLabel', () => {
    it('sends every field in snake_case, including false, and maps the response', async () => {
      mockFetch.mockResolvedValue(okResponse(rawLabel({ is_favorite: false })));
      const label = await todoist.labels.createLabel({
        name: 'work',
        color: 'berry_red',
        isFavorite: false,
        orderKey: 'a0',
      });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        name: 'work',
        color: 'berry_red',
        is_favorite: false,
        order_key: 'a0',
      });
      expect(label).toEqual({ ...expectedLabel, isFavorite: false });
    });

    it('omits undefined fields', async () => {
      mockFetch.mockResolvedValue(okResponse(rawLabel()));
      await todoist.labels.createLabel({ name: 'work', color: undefined });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'work' });
    });

    it('requires name', async () => {
      await expect(todoist.labels.createLabel({ name: '' })).rejects.toThrow('name is required to createLabel');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('updateLabel', () => {
    it('sends every field in snake_case, without labelId, and maps the response', async () => {
      mockFetch.mockResolvedValue(okResponse(rawLabel({ name: 'office', color: 'blue', order_key: 'a1' })));
      const label = await todoist.labels.updateLabel({
        labelId: '2156154810',
        name: 'office',
        color: 'blue',
        isFavorite: true,
        orderKey: 'a1',
      });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels/2156154810`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        name: 'office',
        color: 'blue',
        is_favorite: true,
        order_key: 'a1',
      });
      expect(label).toEqual({ ...expectedLabel, name: 'office', color: 'blue', orderKey: 'a1' });
    });

    it.each([
      [{ isFavorite: false }, { is_favorite: false }],
      [{ color: 0 }, { color: 0 }],
      [{ name: '' }, { name: '' }],
    ])('counts %j as a field to update and sends it', async (fields, body) => {
      mockFetch.mockResolvedValue(okResponse(rawLabel()));
      await todoist.labels.updateLabel({ labelId: '1', ...fields });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual(body);
    });

    it('requires labelId and at least one field', async () => {
      await expect(todoist.labels.updateLabel({ labelId: '', name: 'x' })).rejects.toThrow(
        'labelId is required to updateLabel',
      );
      const nothingToUpdate = 'name, color, isFavorite or orderKey is required to updateLabel';
      await expect(todoist.labels.updateLabel({ labelId: '1' })).rejects.toThrow(nothingToUpdate);
      await expect(todoist.labels.updateLabel({ labelId: '1', name: undefined })).rejects.toThrow(nothingToUpdate);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('deleteLabel', () => {
    it('handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.labels.deleteLabel('2156154810')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels/2156154810`);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });

    it('requires labelId', async () => {
      await expect(todoist.labels.deleteLabel('')).rejects.toThrow('labelId is required to deleteLabel');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getSharedLabelsPage', () => {
    it('sends the query and returns names as plain strings', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: ['errands', 'waiting'], next_cursor: 'n.c' }));
      const page = await todoist.labels.getSharedLabelsPage({ omitPersonal: true, cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(url.pathname).toBe('/api/v1/labels/shared');
      expect(Object.fromEntries(url.searchParams)).toEqual({ omit_personal: 'true', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({ results: ['errands', 'waiting'], nextCursor: 'n.c' });
    });

    it('sends omitPersonal: false, and nothing when it is omitted', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.labels.getSharedLabelsPage({ omitPersonal: false });
      await expect(todoist.labels.getSharedLabelsPage()).resolves.toEqual({ results: [], nextCursor: null });
      expect(calledUrl(mockFetch, 0).search).toBe('?omit_personal=false');
      expect(calledUrl(mockFetch, 1).search).toBe('');
    });
  });

  describe('getSharedLabels', () => {
    it('walks every page keeping the filters', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: ['errands'], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: ['waiting'], next_cursor: null }));
      await expect(todoist.labels.getSharedLabels({ omitPersonal: false })).resolves.toEqual(['errands', 'waiting']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(Object.fromEntries(calledUrl(mockFetch, 0).searchParams)).toEqual({
        omit_personal: 'false',
        limit: '200',
      });
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        omit_personal: 'false',
        cursor: 'c2.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: ['errands', 'waiting'], next_cursor: 'c.x' }));
      await expect(todoist.labels.getSharedLabels({ limit: 1 })).resolves.toEqual(['errands']);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });

    it('rejects an invalid limit', async () => {
      await expect(todoist.labels.getSharedLabels({ limit: 0 })).rejects.toThrow('limit must be a positive integer');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('renameSharedLabel', () => {
    it('sends both names in the body and handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(
        todoist.labels.renameSharedLabel({ name: 'waiting', newName: 'follow-up' }),
      ).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels/shared/rename`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'waiting', new_name: 'follow-up' });
    });

    it('requires name and newName', async () => {
      for (const request of [undefined, {}, { name: '', newName: 'follow-up' }]) {
        await expect(todoist.labels.renameSharedLabel(request as any)).rejects.toThrow(
          new TodoistError('name is required to renameSharedLabel'),
        );
      }
      for (const request of [{ name: 'waiting' }, { name: 'waiting', newName: '' }]) {
        await expect(todoist.labels.renameSharedLabel(request as any)).rejects.toThrow(
          new TodoistError('newName is required to renameSharedLabel'),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status of API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(400, { error: 'Bad Request' }));
      await expect(todoist.labels.renameSharedLabel({ name: 'a', newName: 'b' })).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('removeSharedLabel', () => {
    it('sends the name in the body and handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.labels.removeSharedLabel('waiting')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}labels/shared/remove`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'waiting' });
    });

    it('requires name', async () => {
      await expect(todoist.labels.removeSharedLabel('')).rejects.toThrow('name is required to removeSharedLabel');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status of API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden' }));
      await expect(todoist.labels.removeSharedLabel('waiting')).rejects.toMatchObject({ status: 403 });
    });
  });
});
