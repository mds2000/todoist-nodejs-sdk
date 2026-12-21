import type { Reminder } from '../types';
import type { RawReminder } from '../raw';
import { nullable } from './common';
import { mapDue } from './tasks';

export const mapReminder = (r: RawReminder): Reminder => ({
  id: r.id,
  taskId: r.item_id,
  notifyUid: r.notify_uid,
  type: r.type,
  minuteOffset: nullable(r.minute_offset),
  due: mapDue(r.due),
  isUrgent: Boolean(r.is_urgent),
  isDeleted: Boolean(r.is_deleted),
});
