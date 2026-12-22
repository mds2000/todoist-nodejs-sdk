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
    /** Returns every active reminder (all pages), or at most `limit` reminders. Location reminders are not included. */
    getReminders: async (request: GetRemindersRequest = {}): Promise<Reminder[]> => {
      validateFilters(request, ['taskId'], 'getReminders');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => reminders.getRemindersPage({ ...filters, cursor, limit }), maxResults);
    },
    /** Returns one page of reminders. */
    getRemindersPage: async (request: GetRemindersPageRequest = {}): Promise<Paginated<Reminder>> => {
      validateFilters(request, ['taskId'], 'getRemindersPage');

      const response = await http.callTodoistApi<RawPage<RawReminder>>({
        resource: resources.reminders,
        method: Method.Get,
        query: { task_id: request.taskId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapReminder);
    },
    /** Returns one reminder. Throws `TodoistError` with `status` 404 when it does not exist. */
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
     * Adds a reminder to a task and returns it. `relative` reminders need `minuteOffset`, and `absolute` ones need `due`.
     * Throws `TodoistError` with `status` 403 and `errorTag` `PREMIUM_ONLY` when the user's plan does not allow it.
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
    /** Updates a reminder and returns it. Omitted fields keep their value. */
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
    /** Deletes a reminder. */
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
