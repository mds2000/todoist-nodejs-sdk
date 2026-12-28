import type { ListRequest, PaginationRequest } from './common';

/** Due date of a task, or date of a reminder. */
export interface Due {
  /**
   * `YYYY-MM-DD` for a full day, `YYYY-MM-DDTHH:MM:SS` for a time in the user's timezone, or the same with a final `Z`
   * (UTC) for a time in a fixed timezone. For recurring dates, the current occurrence.
   */
  date: string;
  /** Human-readable representation, e.g. `"every day"`. */
  string: string;
  /** Language of `string`, e.g. `en`. */
  lang: string;
  isRecurring: boolean;
  /** Timezone name, such as `Europe/Madrid`, for due dates with a fixed timezone. Otherwise, `null` or not present. */
  timezone?: string | null;
}

/** Date a task must be done by. It has no time and does not repeat. */
export interface Deadline {
  /** Date in `YYYY-MM-DD` format. */
  date: string;
  /** Language code, e.g. `en`. Todoist does not use it yet. */
  lang: string;
}

/** Estimated time to complete a task. */
export interface Duration {
  /** Positive whole number of `unit`. */
  amount: number;
  unit: 'minute' | 'day';
}

export interface Task {
  id: string;
  /** ID of the user who owns the task. */
  userId: string;
  projectId: string;
  /** `null` when the task is not in a section. */
  sectionId: string | null;
  /** ID of the parent task, or `null` for a top-level task. */
  parentId: string | null;
  /** ID of the user who created the task, or `null` if unknown. */
  addedByUid: string | null;
  /** ID of the user who assigned the task, or `null` if it is not assigned. */
  assignedByUid: string | null;
  /** ID of the user the task is assigned to, or `null` if it is not assigned. */
  responsibleUid: string | null;
  /** Label names, of personal or shared labels. */
  labels: string[];
  /** `null` when the task has no deadline. */
  deadline: Deadline | null;
  /** `null` when the task has no duration. */
  duration: Duration | null;
  /** Whether the task is collapsed in the user's view. */
  isCollapsed: boolean;
  /** Whether the task is completed. */
  checked: boolean;
  isDeleted: boolean;
  /** Creation date and time in ISO 8601 format, e.g. `2025-01-15T10:30:00Z`, or `null` if unknown. */
  addedAt: string | null;
  /** Date and time in ISO 8601 format, or `null` if the task is active. */
  completedAt: string | null;
  /** ID of the user who completed the task, or `null` if the task is active. */
  completedByUid: string | null;
  /** Date and time in ISO 8601 format, or `null` if unknown. */
  updatedAt: string | null;
  /** `null` when the task has no due date. */
  due: Due | null;
  /** From 1 (normal) to 4 (urgent), the reverse of the apps: `p1` is 4. */
  priority: number;
  /** Position among the tasks with the same parent. */
  childOrder: number;
  /**
   * Position among the tasks with the same project, section and parent: tasks sort by comparing keys as text. `null`
   * for tasks that Todoist has not migrated yet.
   */
  orderKey: string | null;
  content: string;
  description: string;
  /** @deprecated The API only returns 0 and the field is marked for removal. Use the comments endpoints instead. */
  noteCount: number;
  /** Position in the day views, such as Today. The lowest number goes first. */
  dayOrder: number;
  /** Times the task has been completed, including each occurrence of a recurring task. */
  completedCount: number;
  /** Times the user has changed the due date to another one, earlier or later. */
  postponedCount: number;
}

export interface CompletedTask {
  id: string;
  /** Same value as `id`. */
  taskId: string;
  content: string;
  projectId: string;
  /** Section of the task. The API can send `null`, although the type does not say so. */
  sectionId?: string;
  /** Date and time in ISO 8601 format, e.g. `2025-01-16T10:30:00Z`. */
  completedAt: string;
  /** ID of the user who owns the task. */
  userId: string;
  /** @deprecated Not returned by API v1 (always `undefined`). */
  note?: string;
}

/** Filters are combined: a task must match all of them. Only an omitted or `undefined` one means "no filter". */
export interface GetTasksRequest extends ListRequest {
  projectId?: string;
  sectionId?: string;
  /** Only return the subtasks of this task. */
  parentId?: string;
  /** Label name, not its ID. */
  label?: string;
  /** Only return the tasks with these IDs. An empty list returns no tasks, without calling the API. */
  ids?: string[];
}

export interface GetTasksPageRequest extends Omit<GetTasksRequest, 'limit'>, PaginationRequest {}

/** @deprecated Use `GetTasksRequest`. */
export type GetAllTasksRequest = GetTasksRequest;

export interface CreateTaskRequest {
  /** Text of the task. Labels written as `@name` are removed from it and added to the task. */
  content: string;
  description?: string;
  /** The Inbox by default. */
  projectId?: string;
  sectionId?: string;
  /** ID of the parent task, to create a subtask. */
  parentId?: string;
  /** Position in the project or section. */
  order?: number;
  /** Label names, not IDs. */
  labels?: string[];
  /** From 1 (normal) to 4 (urgent), the reverse of the apps: `p1` is 4. */
  priority?: number;
  /** Due date in natural language, e.g. `tomorrow at 12:00` or `every monday`. */
  dueString?: string;
  /** Due date without a time, e.g. `2025-02-12`. */
  dueDate?: string;
  /** Due date with a time, e.g. `2025-02-12T12:00:00Z`. */
  dueDatetime?: string;
  /** Language of `dueString`, e.g. `en`. */
  dueLang?: string;
  /**
   * Date the task must be done by, in `YYYY-MM-DD` format: no time and no recurrence.
   * Todoist offers deadlines on the Pro and Business plans.
   */
  deadlineDate?: string;
  /** ID of a user, from `projects.getProjectColaborators` or `user.getUser`. */
  assigneeId?: string;
  /**
   * Positive whole number of `durationUnit`, which is required with it. When the user's plan does not include
   * durations, Todoist ignores it without an error.
   */
  duration?: number;
  durationUnit?: 'minute' | 'day';
}

/** Omitted fields keep their value. */
export interface UpdateTaskRequest {
  taskId: string;
  content?: string;
  description?: string;
  /** Label names, not IDs. Replaces the whole list; `[]` removes every label. */
  labels?: string[];
  /** From 1 (normal) to 4 (urgent), the reverse of the apps: `p1` is 4. */
  priority?: number;
  /** Due date in natural language, e.g. `tomorrow at 12:00` or `every monday`. */
  dueString?: string;
  /** Due date without a time, e.g. `2025-02-12`. */
  dueDate?: string;
  /** Due date with a time, e.g. `2025-02-12T12:00:00Z`. */
  dueDatetime?: string;
  /** Language of `dueString`, e.g. `en`. */
  dueLang?: string;
  /**
   * Date the task must be done by, in `YYYY-MM-DD` format: no time and no recurrence. `null` removes the deadline.
   * Todoist offers deadlines on the Pro and Business plans.
   */
  deadlineDate?: string | null;
  /** ID of a user, from `projects.getProjectColaborators` or `user.getUser`. `null` removes the assignee. */
  assigneeId?: string | null;
  /**
   * Positive whole number of `durationUnit`, which is required with it. `null` in both removes the duration. When the
   * user's plan does not include durations, Todoist ignores it without an error.
   */
  duration?: number | null;
  durationUnit?: 'minute' | 'day' | null;
}

export interface GetTasksByFilterRequest extends ListRequest {
  /**
   * Todoist filter query, from 1 to 1024 characters, e.g. `today | overdue`. Several filters separated by commas are
   * not supported.
   */
  query: string;
  /** Language of `query`, as an IETF tag such as `es`. English by default. */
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
  /**
   * Text to parse: dates, `#Project`, `/Section`, `@label`, `+Assignee`, `p1` to `p4`, `{deadline}`, `!30m` for a
   * reminder and `// description` at the end. `/Section` and `+Assignee` need a project. For a project name with
   * spaces, write a backslash before each space.
   */
  text: string;
  /** Text of a comment to add to the task. Ignored when the user's plan does not include comments. */
  note?: string;
  /**
   * Date of a reminder in natural language, e.g. `tomorrow at 9am`. Ignored, without an error, when it cannot be parsed
   * or set, or when the user's plan does not include reminders.
   */
  reminder?: string;
  /** Adds the default reminder of the user when the task has a due date with a time. `false` by default. */
  autoReminder?: boolean;
}

/** Needs a destination: `projectId`, `sectionId` or `parentId`. */
export interface MoveTaskRequest {
  taskId: string;
  projectId?: string;
  sectionId?: string;
  /** ID of the new parent task. */
  parentId?: string;
}

export interface GetCompletedTasksRequest extends ListRequest {
  /** Which date `since` and `until` apply to: the completion date or the due date. */
  sortBy: 'completionDate' | 'dueDate';
  projectId?: string;
  sectionId?: string;
  /** Page to start from. To paginate by hand, use `getCompletedTasksPage`. */
  cursor?: string;
  /**
   * Start of the period, inclusive, e.g. `2025-01-01T00:00:00Z`. Required by the API: a `TodoistError` is thrown
   * without it.
   */
  since?: string;
  /** End of the period, exclusive. Required by the API: a `TodoistError` is thrown without it. */
  until?: string;
}

export interface GetCompletedTasksPageRequest
  extends Omit<GetCompletedTasksRequest, 'limit' | 'cursor'>, PaginationRequest {}
