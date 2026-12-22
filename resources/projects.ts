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

export const createProjectsResource = (http: HttpClient) => {
  const projects = {
    /** Returns one project. Throws `TodoistError` with `status` 404 when it does not exist. */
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
    /** Returns every project (all pages), or at most `limit` projects. */
    getProjects: async (request: GetProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => projects.getProjectsPage({ cursor, limit }), request.limit),
    /** Returns one page of projects. Pass `nextCursor` back as `cursor` to get the next one. */
    getProjectsPage: async (request: GetProjectsPageRequest = {}): Promise<Paginated<Project>> => {
      const response = await http.callTodoistApi<RawPage<RawProject>>({
        resource: resources.projects,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /** Returns every archived project (all pages), or at most `limit` projects. */
    getArchivedProjects: async (request: GetArchivedProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => projects.getArchivedProjectsPage({ cursor, limit }), request.limit),
    /** Returns one page of archived projects. */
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
     * Case-insensitive; `*` in `query` is a wildcard.
     *
     * Throws `TodoistError` without calling the API when `query` is missing or empty or `limit` is not a positive
     * integer, and with `status` when the API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * const projects = await todoist.projects.searchProjects({ query: 'Client *', limit: 10 });
     */
    searchProjects: async (request: SearchProjectsRequest): Promise<Project[]> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchProjects');
      }

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => projects.searchProjectsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the active projects whose name matches `query`. To get the next page, pass `nextCursor` back
     * as `cursor` with the same filters; it is `null` on the last page.
     *
     * Throws `TodoistError` in the same cases as `searchProjects`, except that the API checks `limit` (200 at most).
     *
     * @example
     * const { results, nextCursor } = await todoist.projects.searchProjectsPage({ query: 'Client *', limit: 10 });
     */
    searchProjectsPage: async (request: SearchProjectsPageRequest): Promise<Paginated<Project>> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchProjectsPage');
      }

      const response = await http.callTodoistApi<RawPage<RawProject>>({
        resource: `${resources.projects}/search`,
        method: Method.Get,
        query: { query: request.query, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /** Returns every collaborator of a project (all pages), or at most `limit` collaborators. */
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
    /** Returns one page of the collaborators of a project. */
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
    /** Creates a project and returns it. */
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
          color: request.color,
          is_favorite: request.isFavorite,
          view_style: request.viewStyle,
        } satisfies BodyKeys<'create_project_api_v1_projects_post'>,
      });
      return mapProject(response);
    },
    /** Updates a project and returns it. Omitted fields keep their value. */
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
        } satisfies BodyKeys<'update_project_api_v1_projects__project_id__post'>,
      });
      return mapProject(response);
    },
    /**
     * Archives a project and returns it. A personal project is archived only for you and stays visible to its other
     * collaborators; a workspace project is archived for every workspace user. `updatedAt` can be the value from before
     * archiving.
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
     * project, for all its applicable workspace users.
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
    /** Deletes a project and all of its sections and tasks. To only remove it from view, use `archiveProject`. */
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
