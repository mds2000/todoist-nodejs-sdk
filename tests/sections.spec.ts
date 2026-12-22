import { Section, Todoist, TodoistError } from '../index';
import {
  API,
  calledUrl,
  errorResponse,
  noContentResponse,
  okResponse,
  rawArchivedSectionsPage,
  rawSection,
} from './helpers';

const expectedSection: Section = {
  id: '3Ty8VQXxpwv28PK3',
  userId: '2671355',
  projectId: '6Jf8VQXxpwv56VQ7',
  addedAt: '2025-01-10T08:00:00Z',
  updatedAt: null,
  archivedAt: null,
  name: 'Groceries',
  description: null,
  orderKey: 'a0',
  isCollapsed: false,
  isArchived: false,
  isDeleted: false,
};

describe('Todoist Sections', () => {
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

  describe('getSectionsPage', () => {
    it('sends snake_case params and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawSection()], next_cursor: 'n.c' }));
      const page = await todoist.sections.getSectionsPage({ projectId: 'p1', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/sections');
      expect(Object.fromEntries(url.searchParams)).toEqual({ project_id: 'p1', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({ results: [expectedSection], nextCursor: 'n.c' });
    });
  });

  describe('getSections', () => {
    it('keeps returning Section[] and walks every page keeping projectId', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawSection({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawSection({ id: '2' })], next_cursor: 'c3.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawSection({ id: '3' })], next_cursor: null }));
      const sections = await todoist.sections.getSections({ projectId: 'p1' });
      expect(sections.map((s) => s.id)).toEqual(['1', '2', '3']);
      expect(Object.fromEntries(calledUrl(mockFetch, 2).searchParams)).toEqual({
        project_id: 'p1',
        cursor: 'c3.x',
        limit: '200',
      });
    });

    it('maps the same fields as getSectionById', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawSection()], next_cursor: null }));
      const sections = await todoist.sections.getSections();
      expect(sections).toEqual([expectedSection]);
      expect(sections[0]).not.toHaveProperty('order');
      expect(sections[0]).not.toHaveProperty('createdAt');
    });

    it('maps non-null optional fields', async () => {
      mockFetch.mockResolvedValue(
        okResponse({
          results: [
            rawSection({
              description: 'Weekly shop',
              updated_at: '2025-01-11T00:00:00Z',
              archived_at: '2025-01-12T00:00:00Z',
              is_archived: true,
            }),
          ],
          next_cursor: null,
        }),
      );
      const [section] = await todoist.sections.getSections();
      expect(section).toMatchObject({
        description: 'Weekly shop',
        updatedAt: '2025-01-11T00:00:00Z',
        archivedAt: '2025-01-12T00:00:00Z',
        isArchived: true,
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse({ results: [rawSection({ id: '1' }), rawSection({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.sections.getSections({ limit: 1 })).resolves.toHaveLength(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });
  });

  describe('searchSectionsPage', () => {
    it('sends the query and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawSection()], next_cursor: 'n.c' }));
      const page = await todoist.sections.searchSectionsPage({
        query: 'Q* 2026',
        projectId: 'p1',
        cursor: 'a.b',
        limit: 20,
      });
      const url = calledUrl(mockFetch);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(url.pathname).toBe('/api/v1/sections/search');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        query: 'Q* 2026',
        project_id: 'p1',
        cursor: 'a.b',
        limit: '20',
      });
      expect(page).toEqual({ results: [expectedSection], nextCursor: 'n.c' });
    });

    it('sends wildcards, escapes and reserved characters unchanged', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      const query = 'A&B * 5\\* \\\\ #1+ñ';
      await expect(todoist.sections.searchSectionsPage({ query })).resolves.toEqual({ results: [], nextCursor: null });
      expect(Object.fromEntries(calledUrl(mockFetch).searchParams)).toEqual({ query });
    });
  });

  describe('searchSections', () => {
    it('walks every page keeping the filters', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawSection({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawSection({ id: '2' })], next_cursor: null }));
      const sections = await todoist.sections.searchSections({ query: 'a', projectId: 'p1' });
      expect(sections.map(({ id }) => id)).toEqual(['1', '2']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(Object.fromEntries(calledUrl(mockFetch, 0).searchParams)).toEqual({
        query: 'a',
        project_id: 'p1',
        limit: '200',
      });
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        query: 'a',
        project_id: 'p1',
        cursor: 'c2.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValue(
        okResponse({ results: [rawSection({ id: '1' }), rawSection({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.sections.searchSections({ query: 'a', limit: 1 })).resolves.toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });

    it.each(['searchSections', 'searchSectionsPage'] as const)('%s accepts at most 1024 characters', async (method) => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.sections[method]({ query: 'a'.repeat(1024) });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      await expect(todoist.sections[method]({ query: 'a'.repeat(1025) })).rejects.toThrow(
        'query must be at most 1024 characters',
      );
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it.each(['searchSections', 'searchSectionsPage'] as const)('%s requires query', async (method) => {
      for (const request of [undefined, {}, { query: '' }, { query: null }]) {
        await expect(todoist.sections[method](request as any)).rejects.toThrow(
          new TodoistError(`query is required to ${method}`),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status of API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(400, { error: 'Bad Request' }));
      await expect(todoist.sections.searchSections({ query: 'a' })).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('createSection / getSectionById / updateSection', () => {
    it('createSection maps with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse(rawSection()));
      const section = await todoist.sections.createSection({ name: 'Groceries', projectId: 'p1' });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'Groceries', project_id: 'p1' });
      expect(section).toEqual(expectedSection);
    });

    it('createSection sends order 0', async () => {
      mockFetch.mockResolvedValue(okResponse(rawSection()));
      await todoist.sections.createSection({ name: 'Groceries', projectId: 'p1', order: 0 });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'Groceries', project_id: 'p1', order: 0 });
    });

    it('getSectionById maps with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse(rawSection()));
      await expect(todoist.sections.getSectionById('3Ty8VQXxpwv28PK3')).resolves.toEqual(expectedSection);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}sections/3Ty8VQXxpwv28PK3`);
    });

    it('updateSection maps with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse(rawSection({ name: 'Renamed' })));
      const section = await todoist.sections.updateSection({ sectionId: 's1', name: 'Renamed' });
      expect(section).toEqual({ ...expectedSection, name: 'Renamed' });
    });

    it('validates required params', async () => {
      await expect(todoist.sections.createSection({ name: '', projectId: 'p' })).rejects.toThrow(
        'name is required to createSection',
      );
      await expect(todoist.sections.createSection({ name: 'x', projectId: '' })).rejects.toThrow(
        'projectId is required to createSection',
      );
      await expect(todoist.sections.getSectionById('')).rejects.toThrow('sectionId is required to getSectionById');
      await expect(todoist.sections.updateSection({ sectionId: '', name: 'x' })).rejects.toThrow(
        'sectionId is required to updateSection',
      );
      await expect(todoist.sections.updateSection({ sectionId: 's', name: '' })).rejects.toThrow(
        'name is required to updateSection',
      );
      await expect(todoist.sections.deleteSection('')).rejects.toThrow('sectionId is required to deleteSection');
    });
  });

  describe('archiveSection / unarchiveSection', () => {
    it('archiveSection posts without a body and returns the mapped section', async () => {
      const archived = { archived_at: '2025-01-17T10:30:00Z', is_archived: true };
      mockFetch.mockResolvedValue(okResponse(rawSection(archived)));
      const section = await todoist.sections.archiveSection('s1');
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}sections/s1/archive`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(section).toEqual({ ...expectedSection, archivedAt: '2025-01-17T10:30:00Z', isArchived: true });
    });

    it('unarchiveSection posts without a body and returns the mapped section', async () => {
      mockFetch.mockResolvedValue(okResponse(rawSection()));
      const section = await todoist.sections.unarchiveSection('s1');
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}sections/s1/unarchive`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(section).toEqual(expectedSection);
    });

    it('validates sectionId', async () => {
      await expect(todoist.sections.archiveSection('')).rejects.toThrow('sectionId is required to archiveSection');
      await expect(todoist.sections.unarchiveSection('')).rejects.toThrow('sectionId is required to unarchiveSection');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getArchivedSectionsPage', () => {
    it('sends snake_case params and adapts the response to a page', async () => {
      mockFetch.mockResolvedValue(okResponse(rawArchivedSectionsPage([rawSection()], 'n.c')));
      const page = await todoist.sections.getArchivedSectionsPage({ projectId: 'p1', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/sections/archived');
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(Object.fromEntries(url.searchParams)).toEqual({ project_id: 'p1', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({ results: [expectedSection], nextCursor: 'n.c' });
    });

    it('returns a null nextCursor on the last page, where the API omits it', async () => {
      mockFetch.mockResolvedValue(okResponse(rawArchivedSectionsPage([])));
      await expect(todoist.sections.getArchivedSectionsPage({ projectId: 'p1' })).resolves.toEqual({
        results: [],
        nextCursor: null,
      });
    });
  });

  describe('getArchivedSections', () => {
    it('walks every page keeping projectId and stops when next_cursor is omitted', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawArchivedSectionsPage([rawSection({ id: '1' })], 'c2.x')))
        .mockResolvedValueOnce(okResponse(rawArchivedSectionsPage([rawSection({ id: '2' })], 'c3.x')))
        .mockResolvedValueOnce(okResponse(rawArchivedSectionsPage([rawSection({ id: '3' })])));
      const sections = await todoist.sections.getArchivedSections({ projectId: 'p1' });
      expect(sections.map((s) => s.id)).toEqual(['1', '2', '3']);
      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect(Object.fromEntries(calledUrl(mockFetch).searchParams)).toEqual({ project_id: 'p1', limit: '200' });
      expect(Object.fromEntries(calledUrl(mockFetch, 2).searchParams)).toEqual({
        project_id: 'p1',
        cursor: 'c3.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse(rawArchivedSectionsPage([rawSection({ id: '1' }), rawSection({ id: '2' })], 'c.x')),
      );
      await expect(todoist.sections.getArchivedSections({ projectId: 'p1', limit: 1 })).resolves.toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });

    it('fails instead of looping when the cursor repeats', async () => {
      mockFetch.mockResolvedValue(okResponse(rawArchivedSectionsPage([rawSection()], 'same.x')));
      await expect(todoist.sections.getArchivedSections({ projectId: 'p1' })).rejects.toThrow('cursor repeated');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('validates projectId and limit', async () => {
      await expect(todoist.sections.getArchivedSections({ projectId: '' })).rejects.toThrow(
        /^projectId is required to getArchivedSections$/,
      );
      await expect(todoist.sections.getArchivedSectionsPage({ projectId: '' })).rejects.toThrow(
        'projectId is required to getArchivedSectionsPage',
      );
      await expect(todoist.sections.getArchivedSections({ projectId: 'p1', limit: 0 })).rejects.toThrow(
        'limit must be a positive integer',
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status when the project is not accessible', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden', error_tag: 'FORBIDDEN' }));
      await expect(todoist.sections.getArchivedSections({ projectId: 'p1' })).rejects.toMatchObject({
        status: 403,
        errorTag: 'FORBIDDEN',
      });
    });
  });

  describe('deleteSection', () => {
    it('handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.sections.deleteSection('s1')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden' }));
      await expect(todoist.sections.deleteSection('s1')).rejects.toMatchObject({ status: 403 });
    });
  });
});
