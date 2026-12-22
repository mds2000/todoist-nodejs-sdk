import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapCompletedTask, mapTask } from '../mappers/tasks';
import { collectAllPages } from '../pagination';
import type { BodyKeys, RawCompletedTasksPage, RawPage, RawTask } from '../raw';
import {
  TodoistError,
  type CompletedTask,
  type CreateTaskRequest,
  type GetCompletedTasksPageRequest,
  type GetCompletedTasksRequest,
  type GetTasksByFilterPageRequest,
  type GetTasksByFilterRequest,
  type GetTasksPageRequest,
  type GetTasksRequest,
  type MoveTaskRequest,
  type Paginated,
  type QuickAddTaskRequest,
  type Task,
  type UpdateTaskRequest,
} from '../types';
import { validateFilters, validateQuery } from '../validation';

const validateTasksRequest = (request: GetTasksPageRequest, method: string): void => {
  validateFilters(request, ['projectId', 'sectionId', 'parentId', 'label'], method);
  // `ids: []` is valid and matches nothing, but an empty ID in the list is a mistake.
  if (request.ids !== undefined && (!request.ids || request.ids.some((id) => !id))) {
    throw new TodoistError(`ids must not be empty in ${method}`);
  }
};

const validateFilterRequest = (request: GetTasksByFilterRequest, method: string): void => {
  validateQuery(request, method);
  validateFilters(request, ['projectId', 'sectionId', 'parentId'], method);
};

const validateCompletedTasksRequest = (request: GetCompletedTasksRequest, method: string): void => {
  for (const field of ['sortBy', 'since', 'until'] as const) {
    if (!request[field]) {
      throw new TodoistError(`${field} is required to ${method}`);
    }
  }
  validateFilters(request, ['projectId', 'sectionId'], method);
};

export const createTasksResource = (http: HttpClient) => {
  const tasks = {
    /**
     * Returns every active task that matches all the filters (all pages), or at most `limit` tasks. For completed ones,
     * use `getCompletedTasks`. Use `getTasksPage` to fetch them page by page.
     *
     * @throws {TodoistError} When a filter is empty or `limit` is not a positive integer.
     *
     * @example
     * const tasks = await todoist.tasks.getTasks({ projectId: 'project-id', label: 'errands' });
     */
    getTasks: async (request: GetTasksRequest = {}): Promise<Task[]> => {
      validateTasksRequest(request, 'getTasks');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => tasks.getTasksPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of active tasks. For the next page, pass `nextCursor` back as `cursor` with the same filters,
     * until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When a filter is empty. With `status` 400 when `cursor` or `limit` is not valid.
     *
     * @example
     * const filters = { projectId: 'project-id', limit: 100 };
     * const first = await todoist.tasks.getTasksPage(filters);
     * if (first.nextCursor) {
     *   const second = await todoist.tasks.getTasksPage({ ...filters, cursor: first.nextCursor });
     * }
     */
    getTasksPage: async (request: GetTasksPageRequest = {}): Promise<Paginated<Task>> => {
      validateTasksRequest(request, 'getTasksPage');
      // The API would read an empty list as "no filter" and return every task.
      if (request.ids?.length === 0) {
        return { results: [], nextCursor: null };
      }

      const response = await http.callTodoistApi<RawPage<RawTask>>({
        resource: resources.tasks,
        method: Method.Get,
        query: {
          project_id: request.projectId,
          section_id: request.sectionId,
          parent_id: request.parentId,
          label: request.label,
          ids: request.ids?.join(','),
          cursor: request.cursor,
          limit: request.limit,
        },
      });
      return mapPage(response, mapTask);
    },
    /**
     * Creates a task from explicit fields and returns it. To parse dates, projects or labels from text, use
     * `quickAddTask`.
     *
     * @throws {TodoistError} When `content` is missing. With `status` when Todoist rejects the task: for example, when
     * a field is not valid or the limit of active tasks of the user's plan is reached.
     *
     * @example
     * const task = await todoist.tasks.createTask({
     *   content: 'Prepare the report',
     *   projectId: 'project-id',
     *   labels: ['work'],
     *   priority: 4, // urgent
     *   dueString: 'every monday at 9am',
     * });
     */
    createTask: async (request: CreateTaskRequest): Promise<Task> => {
      if (!request.content) {
        throw new TodoistError('content is required to createTask');
      }

      const response = await http.callTodoistApi<RawTask>({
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
          ...(request.deadlineDate !== undefined ? { deadline_date: request.deadlineDate } : {}),
          ...(request.assigneeId ? { assignee_id: request.assigneeId } : {}),
          ...(request.duration !== undefined ? { duration: request.duration } : {}),
          ...(request.durationUnit ? { duration_unit: request.durationUnit } : {}),
        },
      });
      return mapTask(response);
    },
    /**
     * Returns one active task. Completed tasks are not returned: use `getCompletedTasks`.
     *
     * @throws {TodoistError} When `taskId` is missing. With `status` 404 when there is no active task with this ID.
     */
    getTaskById: async (taskId: string): Promise<Task> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to getTaskById');
      }

      const response = await http.callTodoistApi<RawTask>({
        resource: `${resources.tasks}/${pathId(taskId)}`,
        method: Method.Get,
      });
      return mapTask(response);
    },
    /**
     * Returns every task completed, or due, in a period (all pages), or at most `limit` tasks. `since` and `until` are
     * required, at most 3 months apart with `completionDate` and 6 weeks apart with `dueDate`. Use
     * `getCompletedTasksPage` to fetch them page by page.
     *
     * A recurring task is only returned when it is completed permanently. For each occurrence, use
     * `activities.getActivities`.
     *
     * @throws {TodoistError} When `sortBy`, `since` or `until` is missing, a filter is empty or `limit` is not a
     * positive integer. With `status` when Todoist rejects the request: for example, 400 when the period is not valid.
     *
     * @example
     * const tasks = await todoist.tasks.getCompletedTasks({
     *   sortBy: 'completionDate',
     *   since: '2026-01-01T00:00:00Z',
     *   until: '2026-02-01T00:00:00Z', // exclusive
     *   projectId: 'project-id',
     * });
     */
    getCompletedTasks: async (request: GetCompletedTasksRequest): Promise<CompletedTask[]> => {
      validateCompletedTasksRequest(request, 'getCompletedTasks');
      const { limit: maxResults, cursor: firstCursor, ...filters } = request;
      return collectAllPages(
        (cursor, limit) => tasks.getCompletedTasksPage({ ...filters, cursor: cursor ?? firstCursor, limit }),
        maxResults,
      );
    },
    /**
     * Returns one page of completed tasks, with the same rules for `since` and `until` as `getCompletedTasks`. For the
     * next page, pass `nextCursor` back as `cursor` with the same filters, until it is `null`. `limit` is the page
     * size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `sortBy`, `since` or `until` is missing or a filter is empty. With `status` 400 when
     * the period, `cursor` or `limit` is not valid.
     *
     * @example
     * const { results, nextCursor } = await todoist.tasks.getCompletedTasksPage({
     *   sortBy: 'dueDate',
     *   since: '2026-01-01T00:00:00Z',
     *   until: '2026-02-01T00:00:00Z',
     *   limit: 100,
     * });
     */
    getCompletedTasksPage: async (request: GetCompletedTasksPageRequest): Promise<Paginated<CompletedTask>> => {
      validateCompletedTasksRequest(request, 'getCompletedTasksPage');

      const endpoint = request.sortBy === 'completionDate' ? 'by_completion_date' : 'by_due_date';
      const response = await http.callTodoistApi<RawCompletedTasksPage>({
        resource: `${resources.tasks}/completed/${endpoint}`,
        method: Method.Get,
        query: {
          since: request.since,
          until: request.until,
          project_id: request.projectId,
          section_id: request.sectionId,
          cursor: request.cursor,
          limit: request.limit,
        },
      });
      // This endpoint returns `items` instead of the usual `results`.
      return mapPage({ results: response.items ?? [], next_cursor: response.next_cursor ?? null }, mapCompletedTask);
    },
    /**
     * Returns every active task that matches a Todoist filter query (all pages), or at most `limit` tasks. Only
     * searches the projects you have joined. Use `getTasksByFilterPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, another filter is empty or `limit`
     * is not a positive integer. With `status` 400 when Todoist does not accept the query.
     *
     * @example
     * const tasks = await todoist.tasks.getTasksByFilter({ query: '(today | overdue) & p1', projectId: 'project-id' });
     */
    getTasksByFilter: async (request: GetTasksByFilterRequest): Promise<Task[]> => {
      validateFilterRequest(request, 'getTasksByFilter');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => tasks.getTasksByFilterPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the active tasks that match a Todoist filter query. For the next page, pass `nextCursor` back
     * as `cursor` with the same filters, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, or another filter is empty. With
     * `status` 400 when `query`, `cursor` or `limit` is not valid.
     *
     * @example
     * const { results, nextCursor } = await todoist.tasks.getTasksByFilterPage({
     *   query: 'today | overdue',
     *   limit: 20,
     * });
     */
    getTasksByFilterPage: async (request: GetTasksByFilterPageRequest): Promise<Paginated<Task>> => {
      validateFilterRequest(request, 'getTasksByFilterPage');

      const response = await http.callTodoistApi<RawPage<RawTask>>({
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
    /**
     * Creates a task from natural language, as Quick Add does in the Todoist apps, and returns it. Text that cannot be
     * parsed stays in the content of the task.
     *
     * @throws {TodoistError} When `text` is missing. With `status` when Todoist rejects the request. The task can exist
     * even then, because it is created before its comment and reminder: check before you retry.
     *
     * @example
     * const task = await todoist.tasks.quickAddTask({
     *   text: 'Call Ana tomorrow at 5pm #Work p1',
     *   note: 'Ask about the budget',
     *   autoReminder: true,
     * });
     */
    quickAddTask: async (request: QuickAddTaskRequest): Promise<Task> => {
      if (!request.text) {
        throw new TodoistError('text is required to quickAddTask');
      }

      const response = await http.callTodoistApi<RawTask>({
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
    /**
     * Makes a completed task active again, and also its parent tasks and its section if they were completed or
     * archived. They go to the end of the list.
     *
     * @throws {TodoistError} When `taskId` is missing. With `status` 404 when the task does not exist.
     */
    reopenTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to reopenTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${pathId(taskId)}/reopen`,
        method: Method.Post,
      });
    },
    /**
     * Completes a task and its subtasks. A recurring task moves to its next occurrence instead.
     *
     * @throws {TodoistError} When `taskId` is missing. With `status` 404 when the task does not exist.
     */
    closeTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to closeTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${pathId(taskId)}/close`,
        method: Method.Post,
      });
    },
    /**
     * Moves a task to another project, section or parent task. Needs a destination.
     *
     * @throws {TodoistError} When `taskId` is missing or there is no destination. With `status` 404 when the task does
     * not exist.
     *
     * @example
     * await todoist.tasks.moveTask({ taskId: 'task-id', sectionId: 'section-id' });
     */
    moveTask: async (request: MoveTaskRequest): Promise<void> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to moveTask');
      }
      if (!request.projectId && !request.sectionId && !request.parentId) {
        throw new TodoistError('projectId, sectionId or parentId is required to moveTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${pathId(request.taskId)}/move`,
        method: Method.Post,
        body: {
          ...(request.projectId ? { project_id: request.projectId } : {}),
          ...(request.sectionId ? { section_id: request.sectionId } : {}),
          ...(request.parentId ? { parent_id: request.parentId } : {}),
        },
      });
    },
    /**
     * Updates a task and returns it. Omitted fields keep their value; `labels` replaces the whole list. To change the
     * project, section or parent task, use `moveTask`.
     *
     * @throws {TodoistError} When `taskId` is missing. With `status` when Todoist rejects the change: for example, 404
     * when the task does not exist.
     *
     * @example
     * const task = await todoist.tasks.updateTask({
     *   taskId: 'task-id',
     *   dueString: 'tomorrow at 10am',
     *   duration: 30,
     *   durationUnit: 'minute',
     *   assigneeId: null, // removes the assignee
     * });
     */
    updateTask: async (request: UpdateTaskRequest): Promise<Task> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to updateTask');
      }

      const response = await http.callTodoistApi<RawTask>({
        resource: `${resources.tasks}/${pathId(request.taskId)}`,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          content: request.content,
          description: request.description,
          labels: request.labels,
          priority: request.priority,
          due_string: request.dueString,
          due_date: request.dueDate,
          due_datetime: request.dueDatetime,
          due_lang: request.dueLang,
          deadline_date: request.deadlineDate,
          assignee_id: request.assigneeId,
          duration: request.duration,
          duration_unit: request.durationUnit,
        } satisfies BodyKeys<'update_task_api_v1_tasks__task_id__post'>,
      });
      return mapTask(response);
    },
    /**
     * Deletes a task and all of its subtasks. To complete it instead, use `closeTask`.
     *
     * @throws {TodoistError} When `taskId` is missing. With `status` 403 when you cannot modify the task, and 404 when
     * it does not exist.
     */
    deleteTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to deleteTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${pathId(taskId)}`,
        method: Method.Delete,
      });
    },
  };
  return tasks;
};
