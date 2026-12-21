import { Label, Todoist } from '../index';
import { calledUrl, okResponse, rawLabel } from './helpers';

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
});
