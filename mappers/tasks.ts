import type { CompletedTask, Deadline, Due, Duration, Task } from '../types';
import type { RawTask } from '../raw';
import { nullable } from './common';

export const mapDue = (due: any): Due | null => {
  if (!due) return null;
  const mapped: Due = {
    date: due.date,
    string: due.string,
    lang: due.lang,
    isRecurring: Boolean(due.is_recurring),
  };
  if (due.timezone !== undefined) mapped.timezone = due.timezone;
  return mapped;
};

const mapDeadline = (deadline: any): Deadline | null =>
  deadline ? { date: deadline.date, lang: deadline.lang } : null;

const mapDuration = (duration: any): Duration | null =>
  duration ? { amount: Number(duration.amount), unit: duration.unit } : null;

export const mapTask = (t: RawTask): Task => ({
  id: t.id,
  userId: t.user_id,
  projectId: t.project_id,
  sectionId: nullable(t.section_id),
  parentId: nullable(t.parent_id),
  addedByUid: nullable(t.added_by_uid),
  assignedByUid: nullable(t.assigned_by_uid),
  responsibleUid: nullable(t.responsible_uid),
  labels: t.labels ?? [],
  deadline: mapDeadline(t.deadline),
  duration: mapDuration(t.duration),
  isCollapsed: Boolean(t.is_collapsed),
  checked: Boolean(t.checked),
  isDeleted: Boolean(t.is_deleted),
  addedAt: nullable(t.added_at),
  completedAt: nullable(t.completed_at),
  completedByUid: nullable(t.completed_by_uid),
  updatedAt: nullable(t.updated_at),
  due: mapDue(t.due),
  priority: t.priority,
  childOrder: t.child_order,
  orderKey: nullable(t.order_key),
  content: t.content,
  description: t.description ?? '',
  noteCount: t.note_count ?? 0,
  dayOrder: t.day_order,
  completedCount: t.completed_count ?? 0,
  postponedCount: t.postponed_count ?? 0,
});

export const mapCompletedTask = (t: RawTask): CompletedTask => ({
  id: t.id,
  taskId: t.id,
  content: t.content,
  projectId: t.project_id,
  // Can be `null` at runtime. The public type does not say so, and widening it would break existing users.
  sectionId: t.section_id as string | undefined,
  // Always set on completed tasks.
  completedAt: t.completed_at as string,
  userId: t.user_id,
});
