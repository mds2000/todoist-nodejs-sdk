import { HttpClient, Method, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapTask } from '../mappers/tasks';
import { collectAllPages } from '../pagination';
import type { RawPage, RawTask } from '../raw';
import {
  TodoistError,
  type CompletedTask,
  type CreateTaskRequest,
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

const validateFilterQuery = (request: { query?: string } | undefined, method: string): void => {
  if (!request?.query) {
    throw new TodoistError(`query is required to ${method}`);
  }
  if (request.query.length > 1024) {
    throw new TodoistError('query must be at most 1024 characters');
  }
};

export const createTasksResource = (http: HttpClient) => {
  const tasks = {
    /** Returns every matching task (all pages), or at most `limit` tasks. */
    getTasks: async ({ limit: maxResults, ...filters }: GetTasksRequest = {}): Promise<Task[]> =>
      collectAllPages((cursor, limit) => tasks.getTasksPage({ ...filters, cursor, limit }), maxResults),
    /** Returns one page of tasks. */
    getTasksPage: async (request: GetTasksPageRequest = {}): Promise<Paginated<Task>> => {
      const response = await http.callTodoistApi<RawPage<RawTask>>({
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
    /** Creates a task from explicit fields and returns it. To parse dates, projects or labels from text, use `quickAddTask`. */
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
          ...(request.assigneeId ? { assignee_id: request.assigneeId } : {}),
          ...(request.duration !== undefined ? { duration: request.duration } : {}),
          ...(request.durationUnit ? { duration_unit: request.durationUnit } : {}),
        },
      });
      return mapTask(response);
    },
    /** Returns one active task. Completed tasks are not returned by this endpoint. */
    getTaskById: async (taskId: string): Promise<Task> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to getTaskById');
      }

      const response = await http.callTodoistApi<RawTask>({
        resource: `${resources.tasks}/${taskId}`,
        method: Method.Get,
      });
      return mapTask(response);
    },
    /**
     * Returns one page of completed tasks (50 by default). The API requires `since` and `until`, at most
     * 3 months apart with `completionDate` and 6 weeks apart with `dueDate`.
     */
    getCompletedTasks: async (request: GetCompletedTasksRequest): Promise<CompletedTask[]> => {
      if (!request.sortBy) {
        throw new TodoistError('sortBy is required to getCompletedTasks');
      }

      const endpoint =
        request.sortBy === 'completionDate'
          ? `${resources.tasks}/completed/by_completion_date`
          : `${resources.tasks}/completed/by_due_date`;

      const response = await http.callTodoistApi({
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
      validateFilterQuery(request, 'getTasksByFilter');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => tasks.getTasksByFilterPage({ ...filters, cursor, limit }), maxResults);
    },
    /** Returns one page of tasks matching a filter query. */
    getTasksByFilterPage: async (request: GetTasksByFilterPageRequest): Promise<Paginated<Task>> => {
      validateFilterQuery(request, 'getTasksByFilterPage');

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
    /** Creates a task from natural language, e.g. `"Call Ana tomorrow at 5pm #Work @phone p1"`. */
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
    /** Reopens a completed task. The API responds `204 No Content`, so nothing is returned. */
    reopenTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to reopenTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${taskId}/reopen`,
        method: Method.Post,
      });
    },
    /** Completes a task and its subtasks. A recurring task moves to its next occurrence instead. */
    closeTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to closeTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${taskId}/close`,
        method: Method.Post,
      });
    },
    /** Moves a task to another project, section or parent task. */
    moveTask: async (request: MoveTaskRequest): Promise<void> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to moveTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${request.taskId}/move`,
        method: Method.Post,
        body: {
          ...(request.projectId ? { project_id: request.projectId } : {}),
          ...(request.sectionId ? { section_id: request.sectionId } : {}),
          ...(request.parentId ? { parent_id: request.parentId } : {}),
        },
      });
    },
    /** Updates a task and returns it. Omitted fields keep their value; `labels` replaces the whole list. */
    updateTask: async (request: UpdateTaskRequest): Promise<Task> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to updateTask');
      }

      const response = await http.callTodoistApi<RawTask>({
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
    /** Deletes a task and all of its subtasks. */
    deleteTask: async (taskId: string): Promise<void> => {
      if (!taskId) {
        throw new TodoistError('taskId is required to deleteTask');
      }

      await http.callTodoistApi({
        resource: `${resources.tasks}/${taskId}`,
        method: Method.Delete,
      });
    },
  };
  return tasks;
};
