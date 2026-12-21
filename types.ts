export const todoistApiUrl = 'https://api.todoist.com/api/v1/';

export const resources = {
  tasks: 'tasks',
  projects: 'projects',
  sections: 'sections',
  labels: 'labels',
  notes: 'notes',
  reminders: 'reminders',
  events: 'events',
  comments: 'comments',
};

export enum Method {
  Get = 'GET',
  Post = 'POST',
  Put = 'PUT',
  Delete = 'DELETE',
}

export interface TodoistCallArgs {
  resource: string;
  method: Method;
  body?: any;
  query?: Record<string, string | number | boolean | null | undefined>;
}

export interface TodoistArgs {
  apiKey: string;
}

export interface TodoistErrorOptions {
  /** Underlying cause (e.g. the parsed API error body or a network error). Never contains the API token. */
  cause?: unknown;
  /** HTTP status code returned by the Todoist API, when the error comes from an HTTP response. */
  status?: number;
  /** Seconds to wait before retrying, from the `Retry-After` header or `error_extra.retry_after`. */
  retryAfter?: number;
  /** Todoist `error_tag`, e.g. `UNAUTHORIZED`, `NOT_FOUND`. */
  errorTag?: string;
  /** Todoist numeric `error_code`. */
  errorCode?: number;
}

export class TodoistError extends Error {
  /** HTTP status code returned by the Todoist API, if any (e.g. 401, 403, 404, 429). */
  public readonly status?: number;
  /** Seconds to wait before retrying, if the API provided it (typically on 429). */
  public readonly retryAfter?: number;
  /** Todoist `error_tag`, if provided in the error body. */
  public readonly errorTag?: string;
  /** Todoist numeric `error_code`, if provided in the error body. */
  public readonly errorCode?: number;

  constructor(message: string, options?: TodoistErrorOptions | { cause?: unknown }) {
    super(message, options && 'cause' in options ? { cause: options.cause } : undefined);
    this.name = 'TodoistError';
    const opts = (options ?? {}) as TodoistErrorOptions;
    if (opts.status !== undefined) this.status = opts.status;
    if (opts.retryAfter !== undefined) this.retryAfter = opts.retryAfter;
    if (opts.errorTag !== undefined) this.errorTag = opts.errorTag;
    if (opts.errorCode !== undefined) this.errorCode = opts.errorCode;
  }
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

/** A single page of a cursor-paginated endpoint. */
export interface Paginated<T> {
  results: T[];
  /** Cursor for the next page, or `null` when there are no more results. */
  nextCursor: string | null;
}

/** Cursor pagination params for `*Page` methods. `limit` is the page size: 50 by default on the API side, max 200. */
export interface PaginationRequest {
  cursor?: string;
  limit?: number;
}

/** Params for list methods that return every result as an array. */
export interface ListRequest {
  /** Maximum number of results to return. When omitted, every page is fetched. */
  limit?: number;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  viewStyle: string;
  icon: string | null;
  orderKey: string | null;
  defaultOrderKey: string | null;
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  isFavorite: boolean;
  isFrozen: boolean;
  isShared: boolean;
  canAssignTasks: boolean;
  canComment: boolean;
  /** Always `false` for workspace projects. */
  inboxProject: boolean;
  creatorUid: string | null;
  role: string | null;
  parentId: string | null;
  publicKey: string;
  createdAt: string | null;
  updatedAt: string | null;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  childOrder?: number;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `defaultOrderKey`. */
  defaultOrder?: number;
  // Workspace-only fields (absent on personal projects)
  workspaceId?: string;
  folderId?: string | null;
  collaboratorRoleDefault?: string;
  isInviteOnly?: boolean | null;
  isLinkSharingEnabled?: boolean;
  status?: 'PLANNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELED';
  isPendingDefaultCollaboratorInvites?: boolean;
  isProjectInsightsEnabled?: boolean;
}

export interface ProjectColaborator {
  id: string;
  name: string;
  email: string;
}

export enum ProjectCollaboratorActionName {
  CREATOR = 'CREATOR',
  ADMIN = 'ADMIN',
  READ_WRITE = 'READ_WRITE',
  READ_ONLY = 'READ_ONLY',
}

export interface Action {
  name: string;
}

export interface CollaboratorAction {
  actions: Action[];
  name: ProjectCollaboratorActionName;
}

export interface ProjectPermissions {
  projectCollaboratorActions: CollaboratorAction[];
  workspaceCollaboratorActions: CollaboratorAction[];
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

export interface Section {
  id: string;
  userId: string;
  projectId: string;
  addedAt: string;
  updatedAt: string | null;
  archivedAt: string | null;
  name: string;
  description: string | null;
  orderKey: string | null;
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  sectionOrder?: number;
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export interface Label {
  id: string;
  name: string;
  color: string;
  orderKey: string | null;
  isFavorite: boolean;
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export interface Due {
  /** `YYYY-MM-DD` for full-day dates, or a datetime (`YYYY-MM-DDTHH:MM:SS[Z]`) when a time is set. */
  date: string;
  /** Human-readable representation, e.g. `"every day"`. */
  string: string;
  lang: string;
  isRecurring: boolean;
  /** Present only for due dates with a fixed timezone. */
  timezone?: string | null;
}

export interface Deadline {
  date: string;
  lang: string;
}

export interface Duration {
  amount: number;
  unit: 'minute' | 'day';
}

export interface Task {
  id: string;
  userId: string;
  projectId: string;
  sectionId: string | null;
  parentId: string | null;
  addedByUid: string | null;
  assignedByUid: string | null;
  responsibleUid: string | null;
  labels: string[];
  deadline: Deadline | null;
  duration: Duration | null;
  isCollapsed: boolean;
  checked: boolean;
  isDeleted: boolean;
  addedAt: string | null;
  completedAt: string | null;
  completedByUid: string | null;
  updatedAt: string | null;
  due: Due | null;
  /** 1 = normal … 4 = urgent. */
  priority: number;
  childOrder: number;
  orderKey: string | null;
  content: string;
  description: string;
  /** @deprecated The API only returns 0 and the field is marked for removal. Use the comments endpoints instead. */
  noteCount: number;
  dayOrder: number;
  completedCount: number;
  postponedCount: number;
}

export interface CompletedTask {
  id: string;
  taskId: string;
  content: string;
  projectId: string;
  sectionId?: string;
  completedAt: string;
  userId: string;
  note?: string;
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface GetProjectsRequest extends ListRequest {}

export interface GetProjectsPageRequest extends PaginationRequest {}

export interface GetArchivedProjectsRequest extends ListRequest {}

export interface GetArchivedProjectsPageRequest extends PaginationRequest {}

export interface GetProjectColaboratorsRequest {
  projectId: string;
  limit?: number;
  publicKey?: string;
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  parentId?: string | number;
  color?: string | number;
  isFavorite?: boolean;
  viewStyle?: string;
}

export interface UpdateProjectRequest {
  projectId: string;
  name?: string;
  description?: string;
  color?: string | number;
  isFavorite?: boolean;
  viewStyle?: string;
  isCollapsed?: boolean;
}

export interface GetTasksRequest extends ListRequest {
  projectId?: string;
  sectionId?: string;
  parentId?: string;
  /** Filter by label name. */
  label?: string;
  /** Sent as a comma-separated list. */
  ids?: string[];
}

export interface GetTasksPageRequest extends Omit<GetTasksRequest, 'limit'>, PaginationRequest {}

/** @deprecated Use `GetTasksRequest`. */
export type GetAllTasksRequest = GetTasksRequest;

export interface GetSectionsRequest extends ListRequest {
  projectId?: string;
}

export interface GetSectionsPageRequest extends Omit<GetSectionsRequest, 'limit'>, PaginationRequest {}

export interface GetLabelsRequest extends ListRequest {}

export interface GetLabelsPageRequest extends PaginationRequest {}

export interface CreateSectionRequest {
  name: string;
  projectId: string;
  order?: number;
}

export interface UpdateSectionRequest {
  sectionId: string;
  name: string;
}

export interface CreateTaskRequest {
  content: string;
  description?: string;
  projectId?: string;
  sectionId?: string;
  parentId?: string;
  order?: number;
  labels?: string[];
  priority?: number;
  dueString?: string;
  dueDate?: string;
  dueDatetime?: string;
  dueLang?: string;
  assigneeId?: string;
  duration?: number;
  durationUnit?: 'minute' | 'day';
}

export interface UpdateTaskRequest {
  taskId: string;
  content?: string;
  description?: string;
  labels?: string[];
  priority?: number;
  dueString?: string;
  dueDate?: string;
  dueDatetime?: string;
  dueLang?: string;
  assigneeId?: string;
  duration?: number;
  durationUnit?: 'minute' | 'day';
}

export interface GetTasksByFilterRequest extends ListRequest {
  /** Todoist filter query, 1–1024 chars, e.g. `"today | overdue"`. */
  query: string;
  /** IETF language tag the query is written in, if not English. */
  lang?: string;
  /** Only return matching tasks in this project (sub-projects excluded). */
  projectId?: string;
  /** Only return matching tasks in this section. */
  sectionId?: string;
  /** Only return matching direct sub-tasks of this task. */
  parentId?: string;
}

export interface GetTasksByFilterPageRequest extends Omit<GetTasksByFilterRequest, 'limit'>, PaginationRequest {}

export interface QuickAddTaskRequest {
  text: string;
  note?: string;
  reminder?: string;
  autoReminder?: boolean;
}

export interface MoveTaskRequest {
  taskId: string;
  projectId?: string;
  sectionId?: string;
  parentId?: string;
}

export interface GetCompletedTasksRequest {
  sortBy: 'completionDate' | 'dueDate';
  projectId?: string;
  sectionId?: string;
  limit?: number;
  cursor?: string;
  since?: string;
  until?: string;
}
