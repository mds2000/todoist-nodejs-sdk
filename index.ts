import { mapLabel, mapPage, mapProject, mapSection, mapTask } from './mappers';
import { collectAllPages } from './pagination';
import {
  CompletedTask,
  CreateProjectRequest,
  CreateSectionRequest,
  CreateTaskRequest,
  GetArchivedProjectsPageRequest,
  GetArchivedProjectsRequest,
  GetCompletedTasksRequest,
  GetLabelsPageRequest,
  GetLabelsRequest,
  GetProjectColaboratorsRequest,
  GetProjectsPageRequest,
  GetProjectsRequest,
  GetSectionsPageRequest,
  GetSectionsRequest,
  GetTasksByFilterPageRequest,
  GetTasksByFilterRequest,
  GetTasksPageRequest,
  GetTasksRequest,
  Label,
  Method,
  MoveTaskRequest,
  Paginated,
  Project,
  ProjectColaborator,
  ProjectPermissions,
  QuickAddTaskRequest,
  Section,
  Task,
  TodoistArgs,
  TodoistCallArgs,
  TodoistError,
  UpdateProjectRequest,
  UpdateSectionRequest,
  UpdateTaskRequest,
  resources,
  todoistApiUrl,
} from './types';

export { TodoistError, ProjectCollaboratorActionName } from './types';
export type {
  Action,
  CollaboratorAction,
  CompletedTask,
  CreateProjectRequest,
  CreateSectionRequest,
  CreateTaskRequest,
  Deadline,
  Due,
  Duration,
  GetAllTasksRequest,
  GetArchivedProjectsPageRequest,
  GetArchivedProjectsRequest,
  GetCompletedTasksRequest,
  GetLabelsPageRequest,
  GetLabelsRequest,
  GetProjectColaboratorsRequest,
  GetProjectsPageRequest,
  GetProjectsRequest,
  GetSectionsPageRequest,
  GetSectionsRequest,
  GetTasksByFilterPageRequest,
  GetTasksByFilterRequest,
  GetTasksPageRequest,
  GetTasksRequest,
  Label,
  ListRequest,
  MoveTaskRequest,
  Paginated,
  PaginationRequest,
  Project,
  ProjectColaborator,
  ProjectPermissions,
  QuickAddTaskRequest,
  Section,
  Task,
  TodoistArgs,
  TodoistErrorOptions,
  UpdateProjectRequest,
  UpdateSectionRequest,
  UpdateTaskRequest,
} from './types';

/** Parses a `Retry-After` header (delta-seconds or HTTP-date) into seconds. */
const parseRetryAfter = (header: string | null | undefined): number | undefined => {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(header);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
};

export class Todoist {
  private readonly apiKey: string;

  constructor({ apiKey }: TodoistArgs) {
    if (!apiKey) {
      throw new TodoistError('Todoist apiKey is required');
    }

    this.apiKey = apiKey;
  }

  /** Removes the API token from any string that could end up in an error. */
  private redact(text: string): string {
    return text.split(this.apiKey).join('[REDACTED]');
  }

  /** Returns a JSON-safe copy of `value` with the API token redacted from every string. */
  private redactDeep(value: unknown): unknown {
    if (value === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(value), (_key, v) => (typeof v === 'string' ? this.redact(v) : v));
    } catch {
      return undefined;
    }
  }

  private validateFilterQuery(request: { query?: string } | undefined, method: string): void {
    if (!request?.query) {
      throw new TodoistError(`query is required to ${method}`);
    }
    if (request.query.length > 1024) {
      throw new TodoistError('query must be at most 1024 characters');
    }
  }

  private async callTodoistApi({ resource, method, body, query }: TodoistCallArgs): Promise<any> {
    let url = `${todoistApiUrl}${resource}`;
    if (query) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
      }
      const qs = params.toString();
      if (qs) url += `?${qs}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new TodoistError(this.redact(`Network error calling Todoist API: ${reason}`));
    }

    // Handle 204 No Content responses (e.g., DELETE, close, reopen)
    if (response.status === 204) {
      return;
    }

    let responseJson: any;
    try {
      responseJson = await response.json();
    } catch {
      responseJson = undefined;
    }

    if (!response.ok) {
      const status = response.status;
      const errorBody = responseJson && typeof responseJson === 'object' ? responseJson : undefined;
      const retryAfter =
        parseRetryAfter(response.headers?.get?.('Retry-After')) ??
        (typeof errorBody?.error_extra?.retry_after === 'number' ? errorBody.error_extra.retry_after : undefined);
      const reason = errorBody?.error ?? (status ? `HTTP ${status}` : 'Unknown error');
      throw new TodoistError(this.redact(`Todoist API error${status ? ` (${status})` : ''}: ${reason}`), {
        status,
        retryAfter,
        errorTag: errorBody?.error_tag,
        errorCode: errorBody?.error_code,
        cause: this.redactDeep(errorBody),
      });
    }

    if (responseJson === undefined) {
      throw new TodoistError('Invalid JSON response from Todoist API', { status: response.status });
    }

    return responseJson;
  }

  public readonly projects = {
    getProjectById: async (projectId: string): Promise<Project> => {
      if (!projectId) {
        throw new TodoistError('projectId is required to getProjectById');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.projects}/${projectId}`,
        method: Method.Get,
      });
      return mapProject(response);
    },
    /** Returns every project (all pages), or at most `limit` projects. */
    getProjects: async (request: GetProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => this.projects.getProjectsPage({ cursor, limit }), request.limit),
    /** Returns one page of projects. Pass `nextCursor` back as `cursor` to get the next one. */
    getProjectsPage: async (request: GetProjectsPageRequest = {}): Promise<Paginated<Project>> => {
      const response = await this.callTodoistApi({
        resource: resources.projects,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    /** Returns every archived project (all pages), or at most `limit` projects. */
    getArchivedProjects: async (request: GetArchivedProjectsRequest = {}): Promise<Project[]> =>
      collectAllPages((cursor, limit) => this.projects.getArchivedProjectsPage({ cursor, limit }), request.limit),
    /** Returns one page of archived projects. */
    getArchivedProjectsPage: async (request: GetArchivedProjectsPageRequest = {}): Promise<Paginated<Project>> => {
      const response = await this.callTodoistApi({
        resource: `${resources.projects}/archived`,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapProject);
    },
    getProjectColaborators: async (request: GetProjectColaboratorsRequest): Promise<ProjectColaborator[]> => {
      if (!request.projectId) {
        throw new TodoistError('projectId is required to getProjectColaborators');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.projects}/${request.projectId}/collaborators`,
        method: Method.Get,
        query: {
          ...(request.limit ? { limit: request.limit } : {}),
          ...(request.publicKey ? { public_key: request.publicKey } : {}),
        },
      });
      return response.results.map((c: any) => ({
        id: c.id,
        name: c.name,
        email: c.email,
      }));
    },
    getProjectPermissions: async (): Promise<ProjectPermissions> => {
      const response = await this.callTodoistApi({
        resource: `${resources.projects}/permissions`,
        method: Method.Get,
      });
      return {
        projectCollaboratorActions: response.project_collaborator_actions.map((action: any) => ({
          name: action.name,
          actions: action.actions.map((a: any) => a.name),
        })),
        workspaceCollaboratorActions: response.workspace_collaborator_actions.map((action: any) => ({
          name: action.name,
          actions: action.actions.map((a: any) => a.name),
        })),
      };
    },
    createProject: async (request: CreateProjectRequest): Promise<Project> => {
      const response = await this.callTodoistApi({
        resource: resources.projects,
        method: Method.Post,
        body: request,
      });
      return mapProject(response);
    },
    updateProject: async (request: UpdateProjectRequest): Promise<Project> => {
      if (!request.projectId) {
        throw new TodoistError('projectId is required to updateProject');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.projects}/${request.projectId}`,
        method: Method.Post,
        body: {
          ...(request.name ? { name: request.name } : {}),
          ...(request.description ? { description: request.description } : {}),
          ...(request.color ? { color: request.color } : {}),
          ...(request.isFavorite ? { is_favorite: request.isFavorite } : {}),
          ...(request.viewStyle ? { view_style: request.viewStyle } : {}),
          ...(request.isCollapsed ? { is_collapsed: request.isCollapsed } : {}),
        },
      });
      return mapProject(response);
    },
  };

  public readonly sections = {
    /** Returns every section (all pages), or at most `limit` sections. */
    getSections: async ({ limit: maxResults, ...filters }: GetSectionsRequest = {}): Promise<Section[]> =>
      collectAllPages((cursor, limit) => this.sections.getSectionsPage({ ...filters, cursor, limit }), maxResults),
    /** Returns one page of sections. */
    getSectionsPage: async (request: GetSectionsPageRequest = {}): Promise<Paginated<Section>> => {
      const response = await this.callTodoistApi({
        resource: resources.sections,
        method: Method.Get,
        query: { project_id: request.projectId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapSection);
    },
    createSection: async (request: CreateSectionRequest): Promise<Section> => {
      if (!request.name) {
        throw new TodoistError('name is required to createSection');
      }
      if (!request.projectId) {
        throw new TodoistError('projectId is required to createSection');
      }

      const response = await this.callTodoistApi({
        resource: resources.sections,
        method: Method.Post,
        body: {
          name: request.name,
          project_id: request.projectId,
          ...(request.order ? { order: request.order } : {}),
        },
      });
      return mapSection(response);
    },
    getSectionById: async (sectionId: string): Promise<Section> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to getSectionById');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.sections}/${sectionId}`,
        method: Method.Get,
      });
      return mapSection(response);
    },
    updateSection: async (request: UpdateSectionRequest): Promise<Section> => {
      if (!request.sectionId) {
        throw new TodoistError('sectionId is required to updateSection');
      }
      if (!request.name) {
        throw new TodoistError('name is required to updateSection');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.sections}/${request.sectionId}`,
        method: Method.Post,
        body: {
          name: request.name,
        },
      });
      return mapSection(response);
    },
    deleteSection: async (sectionId: string): Promise<void> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to deleteSection');
      }

      await this.callTodoistApi({
        resource: `${resources.sections}/${sectionId}`,
        method: Method.Delete,
      });
    },
  };

  public readonly labels = {
    /** Returns every personal label (all pages), or at most `limit` labels. */
    getLabels: async (request: GetLabelsRequest = {}): Promise<Label[]> =>
      collectAllPages((cursor, limit) => this.labels.getLabelsPage({ cursor, limit }), request.limit),
    /** Returns one page of personal labels. */
    getLabelsPage: async (request: GetLabelsPageRequest = {}): Promise<Paginated<Label>> => {
      const response = await this.callTodoistApi({
        resource: resources.labels,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapLabel);
    },
  };

  public readonly tasks = {
    /** Returns every matching task (all pages), or at most `limit` tasks. */
    getTasks: async ({ limit: maxResults, ...filters }: GetTasksRequest = {}): Promise<Task[]> =>
      collectAllPages((cursor, limit) => this.tasks.getTasksPage({ ...filters, cursor, limit }), maxResults),
    /** Returns one page of tasks. */
    getTasksPage: async (request: GetTasksPageRequest = {}): Promise<Paginated<Task>> => {
      const response = await this.callTodoistApi({
        resource: resources.tasks,
        method: Method.Get,
        query: {
          project_id: request.projectId,
          section_id: request.sectionId,
          parent_id: request.parentId,
          label: request.label,
          ids: request.ids?.length ? request.ids.join(',') : undefined,
          cursor: request.cursor,
          limit: request.limit,
        },
      });
      return mapPage(response, mapTask);
    },
    createTask: async (request: CreateTaskRequest): Promise<Task> => {
      if (!request.content) {
        throw new TodoistError('content is required to createTask');
      }

      const response = await this.callTodoistApi({
        resource: resources.tasks,
        method: Method.Post,
        body: {
          content: request.content,
          ...(request.description ? { description: request.description } : {}),
          ...(request.projectId ? { project_id: request.projectId } : {}),
          ...(request.sectionId ? { section_id: request.sectionId } : {}),
          ...(request.parentId ? { parent_id: request.parentId } : {}),
          ...(request.order !== undefined ? { order: request.order } : {}),
          ...(request.labels ? { labels: request.labels } : {}),
          ...(request.priority !== undefined ? { priority: request.priority } : {}),
          ...(request.dueString ? { due_string: request.dueString } : {}),
          ...(request.dueDate ? { due_date: request.dueDate } : {}),
          ...(request.dueDatetime ? { due_datetime: request.dueDatetime } : {}),
          ...(request.dueLang ? { due_lang: request.dueLang } : {}),
          ...(request.assigneeId ? { assignee_id: request.assigneeId } : {}),
          ...(request.duration !== undefined ? { duration: request.duration } : {}),
          ...(request.durationUnit ? { duration_unit: request.durationUnit } : {}),
        },
      });
      return mapTask(response);
    },
    getTaskById: async (taskId: string): Promise<Task> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to getTaskById');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.tasks}/${taskId}`,
        method: Method.Get,
      });
      return mapTask(response);
    },
    getCompletedTasks: async (request: GetCompletedTasksRequest): Promise<CompletedTask[]> => {
      if (!request.sortBy) {
        throw new TodoistError('sortBy is required to getCompletedTasks');
      }

      const endpoint =
        request.sortBy === 'completionDate'
          ? `${resources.tasks}/completed/by_completion_date`
          : `${resources.tasks}/completed/by_due_date`;

      const response = await this.callTodoistApi({
        resource: endpoint,
        method: Method.Get,
        query: {
          ...(request.projectId ? { project_id: request.projectId } : {}),
          ...(request.sectionId ? { section_id: request.sectionId } : {}),
          ...(request.limit ? { limit: request.limit } : {}),
          ...(request.cursor ? { cursor: request.cursor } : {}),
          ...(request.since ? { since: request.since } : {}),
          ...(request.until ? { until: request.until } : {}),
        },
      });
      return response.items.map((item: any) => ({
        id: item.id,
        taskId: item.task_id,
        content: item.content,
        projectId: item.project_id,
        sectionId: item.section_id,
        completedAt: item.completed_at,
        userId: item.user_id,
        note: item.note,
      }));
    },
    /** Returns every task matching a filter query (all pages), or at most `limit` tasks. */
    getTasksByFilter: async (request: GetTasksByFilterRequest): Promise<Task[]> => {
      this.validateFilterQuery(request, 'getTasksByFilter');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages(
        (cursor, limit) => this.tasks.getTasksByFilterPage({ ...filters, cursor, limit }),
        maxResults,
      );
    },
    /** Returns one page of tasks matching a filter query. */
    getTasksByFilterPage: async (request: GetTasksByFilterPageRequest): Promise<Paginated<Task>> => {
      this.validateFilterQuery(request, 'getTasksByFilterPage');

      const response = await this.callTodoistApi({
        resource: `${resources.tasks}/filter`,
        method: Method.Get,
        query: {
          query: request.query,
          lang: request.lang,
          project_id: request.projectId,
          section_id: request.sectionId,
          parent_id: request.parentId,
          cursor: request.cursor,
          limit: request.limit,
        },
      });
      return mapPage(response, mapTask);
    },
    quickAddTask: async (request: QuickAddTaskRequest): Promise<Task> => {
      if (!request.text) {
        throw new TodoistError('text is required to quickAddTask');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.tasks}/quick`,
        method: Method.Post,
        body: {
          text: request.text,
          ...(request.note ? { note: request.note } : {}),
          ...(request.reminder ? { reminder: request.reminder } : {}),
          ...(request.autoReminder !== undefined ? { auto_reminder: request.autoReminder } : {}),
        },
      });
      return mapTask(response);
    },
    /** Reopens a completed task. The API responds `204 No Content`, so nothing is returned. */
    reopenTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to reopenTask');
      }

      await this.callTodoistApi({
        resource: `${resources.tasks}/${taskId}/reopen`,
        method: Method.Post,
      });
    },
    closeTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to closeTask');
      }

      await this.callTodoistApi({
        resource: `${resources.tasks}/${taskId}/close`,
        method: Method.Post,
      });
    },
    moveTask: async (request: MoveTaskRequest): Promise<void> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to moveTask');
      }

      await this.callTodoistApi({
        resource: `${resources.tasks}/${request.taskId}/move`,
        method: Method.Post,
        body: {
          ...(request.projectId ? { project_id: request.projectId } : {}),
          ...(request.sectionId ? { section_id: request.sectionId } : {}),
          ...(request.parentId ? { parent_id: request.parentId } : {}),
        },
      });
    },
    updateTask: async (request: UpdateTaskRequest): Promise<Task> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to updateTask');
      }

      const response = await this.callTodoistApi({
        resource: `${resources.tasks}/${request.taskId}`,
        method: Method.Post,
        body: {
          ...(request.content ? { content: request.content } : {}),
          ...(request.description ? { description: request.description } : {}),
          ...(request.labels ? { labels: request.labels } : {}),
          ...(request.priority !== undefined ? { priority: request.priority } : {}),
          ...(request.dueString ? { due_string: request.dueString } : {}),
          ...(request.dueDate ? { due_date: request.dueDate } : {}),
          ...(request.dueDatetime ? { due_datetime: request.dueDatetime } : {}),
          ...(request.dueLang ? { due_lang: request.dueLang } : {}),
          ...(request.assigneeId ? { assignee_id: request.assigneeId } : {}),
          ...(request.duration !== undefined ? { duration: request.duration } : {}),
          ...(request.durationUnit ? { duration_unit: request.durationUnit } : {}),
        },
      });
      return mapTask(response);
    },
    deleteTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to deleteTask');
      }

      await this.callTodoistApi({
        resource: `${resources.tasks}/${taskId}`,
        method: Method.Delete,
      });
    },
  };
}
