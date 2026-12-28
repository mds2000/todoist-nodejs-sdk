import { Project, ProjectCollaboratorActionName, ProjectPermissions, Todoist, TodoistError } from '../index';
import {
  API,
  calledUrl,
  errorResponse,
  noContentResponse,
  okResponse,
  rawCollaborator,
  rawProject,
  rawWorkspaceProject,
} from './helpers';

const expectedProject: Project = {
  id: '6Jf8VQXxpwv56VQ7',
  name: 'Inbox',
  description: '',
  color: 'charcoal',
  viewStyle: 'list',
  icon: null,
  orderKey: 'a1',
  defaultOrderKey: null,
  isCollapsed: false,
  isArchived: false,
  isDeleted: false,
  isFavorite: true,
  isFrozen: false,
  isShared: false,
  canAssignTasks: false,
  canComment: true,
  inboxProject: true,
  creatorUid: '2671355',
  role: null,
  parentId: null,
  publicKey: 'abc-123',
  createdAt: '2024-12-01T09:00:00Z',
  updatedAt: '2025-01-17T10:30:00Z',
};

describe('Todoist Projects', () => {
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

  describe('getProjectById', () => {
    it('maps a personal project', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject()));
      const project = await todoist.projects.getProjectById('6Jf8VQXxpwv56VQ7');
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/6Jf8VQXxpwv56VQ7`);
      expect(project).toEqual(expectedProject);
      expect(project).not.toHaveProperty('workspaceId');
      expect(project).not.toHaveProperty('childOrder');
    });

    it('maps workspace-only fields', async () => {
      mockFetch.mockResolvedValue(okResponse(rawWorkspaceProject()));
      const project = await todoist.projects.getProjectById('wsProject1');
      expect(project).toMatchObject({
        id: 'wsProject1',
        inboxProject: false,
        workspaceId: '123456',
        folderId: null,
        collaboratorRoleDefault: 'READ_WRITE',
        isInviteOnly: null,
        isLinkSharingEnabled: true,
        status: 'IN_PROGRESS',
        isPendingDefaultCollaboratorInvites: false,
        isProjectInsightsEnabled: false,
      });
    });

    it('requires projectId', async () => {
      await expect(todoist.projects.getProjectById('')).rejects.toThrow('projectId is required to getProjectById');
    });

    it('handles API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'Project not found' }));
      await expect(todoist.projects.getProjectById('123')).rejects.toThrow(TodoistError);
    });
  });

  describe('getProjectsPage', () => {
    it('sends cursor/limit and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawProject()], next_cursor: 'n.c' }));
      const page = await todoist.projects.getProjectsPage({ cursor: 'a.b', limit: 5 });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/projects');
      expect(Object.fromEntries(url.searchParams)).toEqual({ cursor: 'a.b', limit: '5' });
      expect(page).toEqual({ results: [expectedProject], nextCursor: 'n.c' });
    });

    it('works without params', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await expect(todoist.projects.getProjectsPage()).resolves.toEqual({ results: [], nextCursor: null });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects`);
    });
  });

  describe('getProjects', () => {
    it('keeps returning Project[] and walks every page', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: '2' })], next_cursor: null }));
      const projects = await todoist.projects.getProjects();
      expect(Array.isArray(projects)).toBe(true);
      expect(projects.map((p) => p.id)).toEqual(['1', '2']);
      expect(projects[0]).toEqual({ ...expectedProject, id: '1' });
      expect(calledUrl(mockFetch, 1).searchParams.get('cursor')).toBe('c2.x');
    });

    it('keeps the 0.0.12 meaning of limit (at most N projects)', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse({ results: [rawProject({ id: '1' }), rawProject({ id: '2' })], next_cursor: 'c2.x' }),
      );
      const projects = await todoist.projects.getProjects({ limit: 2 });
      expect(projects).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('2');
    });
  });

  describe('getArchivedProjects / getArchivedProjectsPage', () => {
    it('getArchivedProjectsPage returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawProject({ is_archived: true })], next_cursor: null }));
      const page = await todoist.projects.getArchivedProjectsPage({ limit: 10 });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/projects/archived');
      expect(url.searchParams.get('limit')).toBe('10');
      expect(page.results[0]?.isArchived).toBe(true);
      expect(page.nextCursor).toBeNull();
    });

    it('getArchivedProjects keeps returning Project[] and walks pages', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: 'a' })], next_cursor: 'c.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: 'b' })], next_cursor: null }));
      const projects = await todoist.projects.getArchivedProjects();
      expect(projects.map((p) => p.id)).toEqual(['a', 'b']);
      expect(calledUrl(mockFetch, 1).pathname).toBe('/api/v1/projects/archived');
    });
  });

  describe('searchProjectsPage', () => {
    it('sends the query and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawProject(), rawWorkspaceProject()], next_cursor: 'n.c' }));
      const page = await todoist.projects.searchProjectsPage({ query: 'Q* 2026', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(url.pathname).toBe('/api/v1/projects/search');
      expect(Object.fromEntries(url.searchParams)).toEqual({ query: 'Q* 2026', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({
        results: [expectedProject, expect.objectContaining({ id: 'wsProject1', workspaceId: '123456' })],
        nextCursor: 'n.c',
      });
    });

    it('sends wildcards, escapes and reserved characters unchanged', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      const query = 'A&B * 5\\* \\\\ #1+ñ';
      await expect(todoist.projects.searchProjectsPage({ query })).resolves.toEqual({ results: [], nextCursor: null });
      expect(Object.fromEntries(calledUrl(mockFetch).searchParams)).toEqual({ query });
    });
  });

  describe('searchProjects', () => {
    it('walks every page keeping the filters', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawProject({ id: '2' })], next_cursor: null }));
      const projects = await todoist.projects.searchProjects({ query: 'a' });
      expect(projects.map(({ id }) => id)).toEqual(['1', '2']);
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
        okResponse({ results: [rawProject({ id: '1' }), rawProject({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.projects.searchProjects({ query: 'a', limit: 1 })).resolves.toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
    });

    it.each(['searchProjects', 'searchProjectsPage'] as const)('%s accepts at most 1024 characters', async (method) => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.projects[method]({ query: 'a'.repeat(1024) });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      await expect(todoist.projects[method]({ query: 'a'.repeat(1025) })).rejects.toThrow(
        'query must be at most 1024 characters',
      );
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it.each(['searchProjects', 'searchProjectsPage'] as const)('%s requires query', async (method) => {
      for (const request of [undefined, {}, { query: '' }, { query: null }]) {
        await expect(todoist.projects[method](request as any)).rejects.toThrow(
          new TodoistError(`query is required to ${method}`),
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('exposes the status of API errors', async () => {
      mockFetch.mockResolvedValue(errorResponse(400, { error: 'Bad Request' }));
      await expect(todoist.projects.searchProjects({ query: 'a' })).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('getProjectColaborators', () => {
    it('gets project collaborators', async () => {
      mockFetch.mockResolvedValue(
        okResponse({
          results: [
            { id: 'user1', name: 'John Doe', email: 'john@example.com' },
            { id: 'user2', name: 'Jane Smith', email: 'jane@example.com' },
          ],
        }),
      );
      const collaborators = await todoist.projects.getProjectColaborators({ projectId: '123', limit: 10 });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/123/collaborators?limit=10`);
      expect(collaborators).toHaveLength(2);
      expect(collaborators[1]?.email).toBe('jane@example.com');
    });

    it('requires projectId', async () => {
      await expect(todoist.projects.getProjectColaborators({ projectId: '' })).rejects.toThrow(
        /^projectId is required to getProjectColaborators$/,
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('walks every page keeping projectId and publicKey', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawCollaborator({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawCollaborator({ id: '2' })], next_cursor: null }));
      const collaborators = await todoist.projects.getProjectColaborators({ projectId: 'p1', publicKey: 'key' });
      expect(collaborators.map((c) => c.id)).toEqual(['1', '2']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      const urls = [calledUrl(mockFetch, 0), calledUrl(mockFetch, 1)];
      expect(urls.map((url) => url.pathname)).toEqual(Array(2).fill('/api/v1/projects/p1/collaborators'));
      expect(urls.map((url) => Object.fromEntries(url.searchParams))).toEqual([
        { public_key: 'key', limit: '200' },
        { public_key: 'key', limit: '200', cursor: 'c2.x' },
      ]);
    });

    it('caps the total at limit across pages', async () => {
      const page = (size: number, next_cursor: string) =>
        okResponse({ results: Array.from({ length: size }, () => rawCollaborator()), next_cursor });
      mockFetch.mockResolvedValueOnce(page(200, 'c2.x')).mockResolvedValueOnce(page(50, 'c3.x'));
      await expect(todoist.projects.getProjectColaborators({ projectId: 'p1', limit: 250 })).resolves.toHaveLength(250);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect([0, 1].map((n) => calledUrl(mockFetch, n).searchParams.get('limit'))).toEqual(['200', '50']);
    });
  });

  describe('getProjectColaboratorsPage', () => {
    it('sends snake_case params and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawCollaborator()], next_cursor: 'n.c' }));
      const page = await todoist.projects.getProjectColaboratorsPage({
        projectId: 'p1',
        publicKey: 'key',
        cursor: 'a.b',
        limit: 20,
      });
      const url = calledUrl(mockFetch);
      expect(url.pathname).toBe('/api/v1/projects/p1/collaborators');
      expect(Object.fromEntries(url.searchParams)).toEqual({ public_key: 'key', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({
        results: [{ id: 'user1', name: 'John Doe', email: 'john@example.com' }],
        nextCursor: 'n.c',
      });
    });

    it('requires projectId', async () => {
      await expect(todoist.projects.getProjectColaboratorsPage({ projectId: '' })).rejects.toThrow(
        'projectId is required to getProjectColaboratorsPage',
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getProjectPermissions', () => {
    it('gets project permissions', async () => {
      mockFetch.mockResolvedValue(
        okResponse({
          project_collaborator_actions: [
            { name: 'CREATOR', actions: [{ name: 'UPDATE_ITEM' }, { name: 'DELETE_ITEM' }] },
            { name: 'COMPLETE_ONLY', actions: [] },
          ],
          workspace_collaborator_actions: [{ name: 'MEMBER', actions: [{ name: 'UPDATE_ITEM' }] }],
        }),
      );
      const permissions = await todoist.projects.getProjectPermissions();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/permissions`);
      // The annotation also checks at compile time that the declared type matches the returned value.
      const expected: ProjectPermissions = {
        projectCollaboratorActions: [
          { name: 'CREATOR', actions: ['UPDATE_ITEM', 'DELETE_ITEM'] },
          { name: 'COMPLETE_ONLY', actions: [] },
        ],
        workspaceCollaboratorActions: [{ name: 'MEMBER', actions: ['UPDATE_ITEM'] }],
      };
      expect(permissions).toEqual(expected);
    });

    it('types role names as open, and comparable to ProjectCollaboratorActionName', () => {
      type Role = ProjectPermissions['projectCollaboratorActions'][number];
      const roles: Role[] = [
        { name: 'SOME_FUTURE_ROLE', actions: [] },
        { name: ProjectCollaboratorActionName.ADMIN, actions: [] },
      ];
      expect(roles.map((role) => role.name === ProjectCollaboratorActionName.ADMIN)).toEqual([false, true]);
    });
  });

  describe('createProject / updateProject', () => {
    it('createProject maps with the shared mapper', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject({ name: 'New', inbox_project: false })));
      const project = await todoist.projects.createProject({ name: 'New' });
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(project).toEqual({ ...expectedProject, name: 'New', inboxProject: false });
    });

    it('updateProject sends snake_case body and maps', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject({ name: 'Renamed' })));
      const project = await todoist.projects.updateProject({ projectId: '123', name: 'Renamed', viewStyle: 'board' });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/123`);
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'Renamed', view_style: 'board' });
      expect(project.name).toBe('Renamed');
    });

    it('createProject sends every field in snake_case, including false', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject()));
      await todoist.projects.createProject({
        name: 'New',
        description: '',
        parentId: 'p1',
        workspaceId: '123456',
        color: 'blue',
        isFavorite: false,
        viewStyle: 'board',
      });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        name: 'New',
        description: '',
        parent_id: 'p1',
        workspace_id: '123456',
        color: 'blue',
        is_favorite: false,
        view_style: 'board',
      });
    });

    it('createProject omits undefined fields and requires name', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject()));
      await todoist.projects.createProject({ name: 'New', parentId: undefined });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ name: 'New' });
      await expect(todoist.projects.createProject({ name: '' })).rejects.toThrow('name is required to createProject');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('updateProject sends false and empty values', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject()));
      await todoist.projects.updateProject({
        projectId: '123',
        description: '',
        isFavorite: false,
        isCollapsed: false,
      });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
        description: '',
        is_favorite: false,
        is_collapsed: false,
      });
    });

    it.each(['1234', null])('updateProject sends folderId %j', async (folderId) => {
      mockFetch.mockResolvedValue(okResponse(rawWorkspaceProject({ folder_id: folderId })));
      const project = await todoist.projects.updateProject({ projectId: '123', folderId });
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ folder_id: folderId });
      expect(project.folderId).toBe(folderId);
    });

    it('updateProject requires projectId', async () => {
      await expect(todoist.projects.updateProject({ projectId: '' })).rejects.toThrow(
        'projectId is required to updateProject',
      );
    });
  });

  describe('archiveProject / unarchiveProject', () => {
    it('archiveProject posts without a body and maps the project', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject({ is_archived: true })));
      const project = await todoist.projects.archiveProject('6Jf8VQXxpwv56VQ7');
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/6Jf8VQXxpwv56VQ7/archive`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(project).toEqual({ ...expectedProject, isArchived: true });
    });

    it('archiveProject returns isArchived: true although the API responds with the previous state', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject({ is_archived: false })));
      const project = await todoist.projects.archiveProject('6Jf8VQXxpwv56VQ7');
      expect(project).toEqual({ ...expectedProject, isArchived: true });
    });

    it('archiveProject maps a workspace project', async () => {
      mockFetch.mockResolvedValue(okResponse(rawWorkspaceProject({ is_archived: true })));
      const project = await todoist.projects.archiveProject('wsProject1');
      expect(project).toMatchObject({ id: 'wsProject1', isArchived: true, workspaceId: '123456' });
    });

    it('unarchiveProject posts without a body and maps the project', async () => {
      mockFetch.mockResolvedValue(okResponse(rawProject()));
      const project = await todoist.projects.unarchiveProject('6Jf8VQXxpwv56VQ7');
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/6Jf8VQXxpwv56VQ7/unarchive`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
      expect(project).toEqual(expectedProject);
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden' }));
      await expect(todoist.projects.archiveProject('123')).rejects.toMatchObject({ status: 403 });
      await expect(todoist.projects.unarchiveProject('123')).rejects.toMatchObject({ status: 403 });
    });
  });

  describe('deleteProject', () => {
    it('sends DELETE without a body and handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.projects.deleteProject('123')).resolves.toBeUndefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}projects/123`);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'Project not found' }));
      await expect(todoist.projects.deleteProject('123')).rejects.toMatchObject({ status: 404 });
    });
  });

  it.each(['archiveProject', 'unarchiveProject', 'deleteProject'] as const)(
    '%s requires projectId and sends no request without it',
    async (method) => {
      const call = todoist.projects[method]('');
      await expect(call).rejects.toThrow(TodoistError);
      await expect(call).rejects.toThrow(`projectId is required to ${method}`);
      expect(mockFetch).not.toHaveBeenCalled();
    },
  );
});
