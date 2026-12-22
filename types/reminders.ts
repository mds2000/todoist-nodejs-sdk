import type { ListRequest, PaginationRequest } from './common';
import type { Due } from './tasks';

/** Reminder of a task. Location reminders are not supported. */
export interface Reminder {
  id: string;
  /** ID of the task that owns the reminder. */
  taskId: string;
  /** ID of the user who receives the reminder. */
  notifyUid: string;
  /** `relative`: some minutes before the task is due. `absolute`: at a fixed date and time. */
  type: 'relative' | 'absolute';
  /** Minutes before the task due time, for `relative` reminders. `0` means at the due time. */
  minuteOffset: number | null;
  /** When the reminder fires, or `null` if unset. */
  due: Due | null;
  /** Urgent reminders trigger an alarm on the user's designated device. */
  isUrgent: boolean;
  isDeleted: boolean;
}

export interface GetRemindersRequest extends ListRequest {
  /** Only return the reminders of this task. */
  taskId?: string;
}

export interface GetRemindersPageRequest extends Omit<GetRemindersRequest, 'limit'>, PaginationRequest {}

/** When an absolute reminder fires. Set `date` or `string`. */
export interface ReminderDueRequest {
  /** ISO 8601 date with time, e.g. `2025-02-12T09:00:00`. */
  date?: string;
  /** Natural-language date with time, e.g. `"tomorrow at 9am"`. */
  string?: string;
  /** Language `string` is written in, e.g. `en`. */
  lang?: string;
  /** Timezone of the date, e.g. `Europe/Madrid`. */
  timezone?: string;
  /** Whether the reminder repeats. */
  isRecurring?: boolean;
}

interface ReminderOptions {
  /** How the reminder is delivered. The API does not return this value. */
  service?: 'email' | 'push';
  /**
   * Urgent reminders trigger an alarm on the user's designated device. `false` by default when you create a reminder.
   */
  isUrgent?: boolean;
  /**
   * ID of the user who receives the reminder. Must be a collaborator of the task's project. When you create a reminder,
   * it is you by default.
   */
  notifyUid?: string;
}

/** Reminder that fires some minutes before the task is due. The task needs a due date with a time. */
export interface CreateRelativeReminderRequest extends ReminderOptions {
  type: 'relative';
  taskId: string;
  /** Minutes before the task due time. `0` means at the due time. */
  minuteOffset: number;
  due?: never;
}

/** Reminder that fires at a fixed date and time. */
export interface CreateAbsoluteReminderRequest extends ReminderOptions {
  type: 'absolute';
  taskId: string;
  due: ReminderDueRequest;
  minuteOffset?: never;
}

export type CreateReminderRequest = CreateRelativeReminderRequest | CreateAbsoluteReminderRequest;

/** Omitted fields keep their value. The type and the task of a reminder cannot be changed. */
export interface UpdateReminderRequest extends ReminderOptions {
  reminderId: string;
  /** For `relative` reminders: minutes before the task due time. `0` means at the due time. */
  minuteOffset?: number;
  /** For `absolute` reminders: when it fires. */
  due?: ReminderDueRequest;
}
