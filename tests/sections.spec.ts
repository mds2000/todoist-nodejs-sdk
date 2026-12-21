import { Section, Todoist } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawSection } from './helpers';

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
