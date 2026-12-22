import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapReminder } from '../mappers/reminders';
import { collectAllPages } from '../pagination';
import type { BodyKeys, RawPage, RawReminder, RawReminderDueInput } from '../raw';
import {
  TodoistError,
  type CreateReminderRequest,
  type GetRemindersPageRequest,
  type GetRemindersRequest,
  type Paginated,
  type Reminder,
  type ReminderDueRequest,
  type UpdateReminderRequest,
} from '../types';
import { validateFilters } from '../validation';

const toRawDue = (due: ReminderDueRequest, method: string): RawReminderDueInput => {
  if (!due.date && !due.string) {
    throw new TodoistError(`due.date or due.string is required to ${method}`);
  }
  return {
    date: due.date,
    string: due.string,
    lang: due.lang,
    timezone: due.timezone,
    is_recurring: due.isRecurring,
  };
};

export const createRemindersResource = (http: HttpClient) => {
  const reminders = {
    /**
     * Returns every active reminder (all pages), or at most `limit` reminders. Location reminders are not included. Use
     * `getRemindersPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `taskId` is empty or `limit` is not a positive integer.
     */
    getReminders: async (request: GetRemindersRequest = {}): Promise<Reminder[]> => {
      validateFilters(request, ['taskId'], 'getReminders');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => reminders.getRemindersPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of active reminders. Location reminders are not included. For the next page, pass `nextCursor`
     * back as `cursor` with the same `taskId`, until it is `null`. `limit` is the page size: 50 by default, 200 at
     * most.
     *
     * @throws {TodoistError} When `taskId` is empty. With `status` 400 when `cursor` or `limit` is not valid.
     */
    getRemindersPage: async (request: GetRemindersPageRequest = {}): Promise<Paginated<Reminder>> => {
      validateFilters(request, ['taskId'], 'getRemindersPage');

      const response = await http.callTodoistApi<RawPage<RawReminder>>({
        resource: resources.reminders,
        method: Method.Get,
        query: { task_id: request.taskId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapReminder);
    },
    /**
     * Returns one reminder.
     *
     * @throws {TodoistError} When `reminderId` is missing. With `status` 404 when the reminder does not exist.
     */
    getReminderById: async (reminderId: string): Promise<Reminder> => {
      if (!reminderId) {
        throw new TodoistError('reminderId is required to getReminderById');
      }

      const response = await http.callTodoistApi<RawReminder>({
        resource: `${resources.reminders}/${pathId(reminderId)}`,
        method: Method.Get,
      });
      return mapReminder(response);
    },
    /**
     * Adds a reminder to a task and returns it. `relative` reminders need `minuteOffset` and a task that has a due date
     * with a time. `absolute` ones need `due`.
     *
     * @throws {TodoistError} When `taskId`, `type`, or the field that the type needs is missing. With `status` 403 and
     * `errorTag` `PREMIUM_ONLY` when the user's plan does not allow the reminder.
     *
     * @example
     * // 30 minutes before the task is due
     * await todoist.reminders.createReminder({ type: 'relative', taskId: 'task-id', minuteOffset: 30 });
     * // At a fixed date and time
     * await todoist.reminders.createReminder({
     *   type: 'absolute',
     *   taskId: 'task-id',
     *   due: { date: '2026-02-12T09:00:00', timezone: 'Europe/Madrid' },
     * });
     */
    createReminder: async (request: CreateReminderRequest): Promise<Reminder> => {
      if (!request.taskId) {
        throw new TodoistError('taskId is required to createReminder');
      }
      if (!request.type) {
        throw new TodoistError('type is required to createReminder');
      }
      if (request.type === 'relative' && typeof request.minuteOffset !== 'number') {
        throw new TodoistError('minuteOffset is required to createReminder');
      }
      if (request.type === 'absolute' && !request.due) {
        throw new TodoistError('due is required to createReminder');
      }

      const response = await http.callTodoistApi<RawReminder>({
        resource: resources.reminders,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          task_id: request.taskId,
          reminder_type: request.type,
          minute_offset: request.minuteOffset,
          due: request.due && toRawDue(request.due, 'createReminder'),
          service: request.service,
          is_urgent: request.isUrgent,
          notify_uid: request.notifyUid,
        } satisfies BodyKeys<'create_reminder_api_v1_reminders_post'>,
      });
      return mapReminder(response);
    },
    /**
     * Updates a reminder and returns it. Omitted fields keep their value.
     *
     * `minuteOffset` is for `relative` reminders and `due` for `absolute` ones. `service`, `isUrgent` and `notifyUid`
     * apply to both. The type and the task cannot be changed.
     *
     * @throws {TodoistError} When `reminderId` is missing, or `due` has neither `date` nor `string`. With `status` 404
     * when the reminder does not exist.
     *
     * @example
     * // A relative reminder
     * await todoist.reminders.updateReminder({ reminderId: 'reminder-id', minuteOffset: 60 });
     * // An absolute reminder
     * await todoist.reminders.updateReminder({ reminderId: 'reminder-id', due: { string: 'tomorrow at 9am' } });
     */
    updateReminder: async (request: UpdateReminderRequest): Promise<Reminder> => {
      if (!request.reminderId) {
        throw new TodoistError('reminderId is required to updateReminder');
      }

      const response = await http.callTodoistApi<RawReminder>({
        resource: `${resources.reminders}/${pathId(request.reminderId)}`,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          minute_offset: request.minuteOffset,
          due: request.due && toRawDue(request.due, 'updateReminder'),
          service: request.service,
          is_urgent: request.isUrgent,
          notify_uid: request.notifyUid,
        } satisfies BodyKeys<'update_reminder_api_v1_reminders__reminder_id__post'>,
      });
      return mapReminder(response);
    },
    /**
     * Deletes a reminder. Its task is kept.
     *
     * @throws {TodoistError} When `reminderId` is missing. With `status` 404 when the reminder does not exist.
     */
    deleteReminder: async (reminderId: string): Promise<void> => {
      if (!reminderId) {
        throw new TodoistError('reminderId is required to deleteReminder');
      }

      await http.callTodoistApi({
        resource: `${resources.reminders}/${pathId(reminderId)}`,
        method: Method.Delete,
      });
    },
  };
  return reminders;
};
