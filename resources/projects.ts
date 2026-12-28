import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapCollaborator, mapProject } from '../mappers/projects';
import { collectAllPages } from '../pagination';
import type { BodyKeys, JsonResponse, RawCollaborator, RawPage, RawProject } from '../raw';
import {
  TodoistError,
  type CreateProjectRequest,
  type GetArchivedProjectsPageRequest,
  type GetArchivedProjectsRequest,
  type GetProjectColaboratorsPageRequest,
  type GetProjectColaboratorsRequest,
  type GetProjectsPageRequest,
  type GetProjectsRequest,
  type Paginated,
  type Project,
  type ProjectColaborator,
  type ProjectPermissions,
  type SearchProjectsPageRequest,
  type SearchProjectsRequest,
  type UpdateProjectRequest,
} from '../types';
import { validateQuery } from '../validation';

export const createProjectsResource = (http: HttpClient) => {
  const projects = {
    /**
     * Returns one project.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 404 when the project does not exist.
     */
    getProjectById: async (projectId: string): Promise<Project> => {
      if (!projectId) {
        throw new TodoistError('projectId is required to getProjectById');
      }

      const response = await http.callTodoistApi<RawProject>({
        resource: `${resources.projects}/${pathId(projectId)}`,
        method: Method.Get,
      });
      return mapProject(response);
    },
    /**
     * Returns every active project (all pages), or at most `limit` projects. For archived ones, use
     * `getArchivedProjects`. Use `getProjectsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `limit` is not a positive integer.
     */
    getProjects: async (request: GetProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => projects.getProjectsPage({ cursor, limit }), request.limit),
    /**
     * Returns one page of active projects. For the next page, pass `nextCursor` back as `cursor`, until it is `null`.
     * `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} With `status` 400 when `cursor` or `limit` is not valid.
     *
     * @example
     * let cursor: string | undefined;
     * do {
     *   const page = await todoist.projects.getProjectsPage({ cursor, limit: 100 });
     *   console.log(page.results.map((project) => project.name));
     *   cursor = page.nextCursor ?? undefined;
     * } while (cursor);
     */
    getProjectsPage: async (request: GetProjectsPageRequest = {}): Promise<Paginated<Project>> => {
      const response = await http.callTodoistApi<RawPage<RawProject>>({
        resource: resources.projects,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /**
     * Returns every archived project (all pages), or at most `limit` projects. Use `getArchivedProjectsPage` to fetch
     * them page by page.
     *
     * @throws {TodoistError} When `limit` is not a positive integer.
     */
    getArchivedProjects: async (request: GetArchivedProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => projects.getArchivedProjectsPage({ cursor, limit }), request.limit),
    /**
     * Returns one page of archived projects. For the next page, pass `nextCursor` back as `cursor`, until it is `null`.
     * `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} With `status` 400 when `cursor` or `limit` is not valid.
     */
    getArchivedProjectsPage: async (request: GetArchivedProjectsPageRequest = {}): Promise<Paginated<Project>> => {
      const response = await http.callTodoistApi<RawPage<RawProject>>({
        resource: `${resources.projects}/archived`,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /**
     * Searches active projects by name and returns every match (all pages), or at most `limit` projects.
     * Case-insensitive. `query` must match the whole name, unless it has the `*` wildcard. Use `searchProjectsPage` to
     * fetch the matches page by page.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, or `limit` is not a positive
     * integer.
     *
     * @example
     * const projects = await todoist.projects.searchProjects({ query: 'Client *', limit: 10 });
     */
    searchProjects: async (request: SearchProjectsRequest): Promise<Project[]> => {
      validateQuery(request, 'searchProjects');

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => projects.searchProjectsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the active projects whose name matches `query`. For the next page, pass `nextCursor` back as
     * `cursor` with the same `query`, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters. With `status` 400 when `cursor` or
     * `limit` is not valid.
     *
     * @example
     * const { results, nextCursor } = await todoist.projects.searchProjectsPage({ query: 'Client *', limit: 10 });
     */
    searchProjectsPage: async (request: SearchProjectsPageRequest): Promise<Paginated<Project>> => {
      validateQuery(request, 'searchProjectsPage');

      const response = await http.callTodoistApi<RawPage<RawProject>>({
        resource: `${resources.projects}/search`,
        method: Method.Get,
        query: { query: request.query, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /**
     * Returns every collaborator of a project (all pages), or at most `limit` collaborators. Use
     * `getProjectColaboratorsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `projectId` is missing or `limit` is not a positive integer. With `status` 404 when
     * the project does not exist.
     *
     * @example
     * const collaborators = await todoist.projects.getProjectColaborators({ projectId: 'project-id' });
     */
    getProjectColaborators: async (request: GetProjectColaboratorsRequest): Promise<ProjectColaborator[]> => {
      if (!request?.projectId) {
        throw new TodoistError('projectId is required to getProjectColaborators');
      }

      const { limit: maxResults, ...filters } = request;
      return collectAllPages(
        (cursor, limit) => projects.getProjectColaboratorsPage({ ...filters, cursor, limit }),
        maxResults,
      );
    },
    /**
     * Returns one page of the collaborators of a project. For the next page, pass `nextCursor` back as `cursor` with
     * the same filters, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 400 when `cursor` or `limit` is not valid, and
     * 404 when the project does not exist.
     */
    getProjectColaboratorsPage: async (
      request: GetProjectColaboratorsPageRequest,
    ): Promise<Paginated<ProjectColaborator>> => {
      if (!request?.projectId) {
        throw new TodoistError('projectId is required to getProjectColaboratorsPage');
      }

      const response = await http.callTodoistApi<RawPage<RawCollaborator>>({
        resource: `${resources.projects}/${pathId(request.projectId)}/collaborators`,
        method: Method.Get,
        query: { public_key: request.publicKey, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapCollaborator);
    },
    /** Returns the available collaborator roles and the actions each one allows. */
    getProjectPermissions: async (): Promise<ProjectPermissions> => {
      const response = await http.callTodoistApi<JsonResponse<'permissions_api_v1_projects_permissions_get'>>({
        resource: `${resources.projects}/permissions`,
        method: Method.Get,
      });
      return {
        projectCollaboratorActions: response.project_collaborator_actions.map((action) => ({
          name: action.name,
          actions: action.actions.map((a) => a.name),
        })),
        workspaceCollaboratorActions: response.workspace_collaborator_actions.map((action) => ({
          name: action.name,
          actions: action.actions.map((a) => a.name),
        })),
      };
    },
    /**
     * Creates a project and returns it. It is a personal project, unless `workspaceId` is given. To put it in a folder of
     * the workspace, use `updateProject` with `folderId`.
     *
     * @throws {TodoistError} When `name` is missing. With `status` when Todoist rejects the project: for example, when
     * the limit of active projects of the user's plan is reached, or 404 when the workspace does not exist.
     *
     * @example
     * const project = await todoist.projects.createProject({
     *   name: 'Vacation planning',
     *   color: 'sky_blue',
     *   viewStyle: 'board',
     * });
     */
    createProject: async (request: CreateProjectRequest): Promise<Project> => {
      if (!request.name) {
        throw new TodoistError('name is required to createProject');
      }

      const response = await http.callTodoistApi<RawProject>({
        resource: resources.projects,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          name: request.name,
          description: request.description,
          parent_id: request.parentId,
          workspace_id: request.workspaceId,
          color: request.color,
          is_favorite: request.isFavorite,
          view_style: request.viewStyle,
        } satisfies BodyKeys<'create_project_api_v1_projects_post'>,
      });
      return mapProject(response);
    },
    /**
     * Updates a project and returns it. Omitted fields keep their value.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 404 when the project or the folder does not
     * exist, and 400 when `folderId` is given for a personal project.
     *
     * @example
     * const project = await todoist.projects.updateProject({
     *   projectId: 'project-id',
     *   name: 'Trip to Japan',
     *   isFavorite: true,
     * });
     */
    updateProject: async (request: UpdateProjectRequest): Promise<Project> => {
      if (!request.projectId) {
        throw new TodoistError('projectId is required to updateProject');
      }

      const response = await http.callTodoistApi<RawProject>({
        resource: `${resources.projects}/${pathId(request.projectId)}`,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          name: request.name,
          description: request.description,
          color: request.color,
          is_favorite: request.isFavorite,
          view_style: request.viewStyle,
          is_collapsed: request.isCollapsed,
          folder_id: request.folderId,
        } satisfies BodyKeys<'update_project_api_v1_projects__project_id__post'>,
      });
      return mapProject(response);
    },
    /**
     * Archives a project and returns it. A personal project is archived only for you and stays visible to its other
     * collaborators; a workspace project is archived for every workspace user. `updatedAt` can be the value from before
     * archiving.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 404 when the project does not exist.
     */
    archiveProject: async (projectId: string): Promise<Project> => {
      if (!projectId) {
        throw new TodoistError('projectId is required to archiveProject');
      }

      const response = await http.callTodoistApi<RawProject>({
        resource: `${resources.projects}/${pathId(projectId)}/archive`,
        method: Method.Post,
      });
      // The API responds with the project as it was before archiving it, so `is_archived` is still `false`.
      return { ...mapProject(response), isArchived: true };
    },
    /**
     * Makes an archived project active again and returns it. A personal project is restored only for you; a workspace
     * project, for all its applicable workspace users. A sub-project comes back without its parent (`parentId: null`).
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 404 when the project does not exist.
     */
    unarchiveProject: async (projectId: string): Promise<Project> => {
      if (!projectId) {
        throw new TodoistError('projectId is required to unarchiveProject');
      }

      const response = await http.callTodoistApi<RawProject>({
        resource: `${resources.projects}/${pathId(projectId)}/unarchive`,
        method: Method.Post,
      });
      return mapProject(response);
    },
    /**
     * Deletes a project and everything in it: its sections, its tasks and its sub-projects. To only remove it from
     * view, use `archiveProject`.
     *
     * A workspace project must be archived first, and only an admin can delete it.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 403 when you are not allowed to delete the
     * project, and 404 when it does not exist.
     */
    deleteProject: async (projectId: string): Promise<void> => {
      if (!projectId) {
        throw new TodoistError('projectId is required to deleteProject');
      }

      await http.callTodoistApi({
        resource: `${resources.projects}/${pathId(projectId)}`,
        method: Method.Delete,
      });
    },
  };
  return projects;
};
