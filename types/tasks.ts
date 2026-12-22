import type { ListRequest, PaginationRequest } from './common';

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
  /** Same value as `id`. */
  taskId: string;
  content: string;
  projectId: string;
  sectionId?: string;
  completedAt: string;
  userId: string;
  /** @deprecated Not returned by API v1 (always `undefined`). */
  note?: string;
}

export interface GetTasksRequest extends ListRequest {
  projectId?: string;
  sectionId?: string;
  parentId?: string;
  /** Filter by label name. */
  label?: string;
  /** Sent as a comma-separated list. An empty list returns no tasks, without calling the API. */
  ids?: string[];
}

export interface GetTasksPageRequest extends Omit<GetTasksRequest, 'limit'>, PaginationRequest {}

/** @deprecated Use `GetTasksRequest`. */
export type GetAllTasksRequest = GetTasksRequest;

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
  /**
   * Date the task must be done by, in `YYYY-MM-DD` format: no time and no recurrence.
   * Todoist offers deadlines on the Pro and Business plans.
   */
  deadlineDate?: string;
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
  /**
   * Date the task must be done by, in `YYYY-MM-DD` format: no time and no recurrence. `null` removes the deadline.
   * Todoist offers deadlines on the Pro and Business plans.
   */
  deadlineDate?: string | null;
  /** `null` removes the assignee. */
  assigneeId?: string | null;
  /** Requires `durationUnit`. `null` in both removes the duration. */
  duration?: number | null;
  durationUnit?: 'minute' | 'day' | null;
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

export interface GetCompletedTasksRequest extends ListRequest {
  sortBy: 'completionDate' | 'dueDate';
  projectId?: string;
  sectionId?: string;
  /** Page to start from. To paginate by hand, use `getCompletedTasksPage`. */
  cursor?: string;
  /** Start of the period, e.g. `2025-01-01T00:00:00Z`. Required by the API: a `TodoistError` is thrown without it. */
  since?: string;
  /** End of the period. Required by the API: a `TodoistError` is thrown without it. */
  until?: string;
}

export interface GetCompletedTasksPageRequest
  extends Omit<GetCompletedTasksRequest, 'limit' | 'cursor'>, PaginationRequest {}
