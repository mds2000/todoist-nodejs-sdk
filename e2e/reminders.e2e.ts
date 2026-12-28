import type { Reminder } from '../index';
import {
  createProject,
  date,
  expectComplete,
  expectStatus,
  ids,
  itWithoutPlan,
  itWithPlan,
  tag,
  todoist,
} from './helpers';

const { reminders } = todoist;

describe('reminders', () => {
  let taskId: string;
  let reminder: Reminder;

  beforeAll(async () => {
    const project = await createProject('reminders');
    const task = await todoist.tasks.createTask({ content: tag, projectId: project.id, dueString: 'tomorrow at 9am' });
    taskId = task.id;
    // Every plan includes reminders at the due time.
    reminder = await reminders.createReminder({ type: 'relative', taskId, minuteOffset: 0 });
  });

  it('createReminder at the due time', () => {
    expectComplete(reminder);
    expect(reminder).toMatchObject({ type: 'relative', taskId, minuteOffset: 0, isDeleted: false });
  });

  it('getReminderById, getReminders and getRemindersPage return it', async () => {
    expect((await reminders.getReminderById(reminder.id)).taskId).toBe(taskId);
    expect(ids(await reminders.getReminders({ taskId }))).toContain(reminder.id);
    expect((await reminders.getRemindersPage({ taskId, limit: 1 })).results).toHaveLength(1);
  });

  it('updateReminder', async () => {
    const updated = await reminders.updateReminder({ reminderId: reminder.id, minuteOffset: 0 });
    expect(updated).toMatchObject({ id: reminder.id, minuteOffset: 0 });
  });

  itWithPlan('reminders', 'before the due time, and at a date', async () => {
    const before = await reminders.createReminder({ type: 'relative', taskId, minuteOffset: 30 });
    expect(before.minuteOffset).toBe(30);
    const updated = await reminders.updateReminder({ reminderId: before.id, minuteOffset: 45 });
    expect(updated.minuteOffset).toBe(45);

    const at = await reminders.createReminder({ type: 'absolute', taskId, due: { date: `${date(3)}T09:00:00` } });
    expect(at.type).toBe('absolute');
    expect(at.due?.date).toContain(date(3));
  });

  itWithoutPlan('reminders', 'any other reminder gives 403', async () => {
    await expectStatus(reminders.createReminder({ type: 'relative', taskId, minuteOffset: 30 }), 403, 'PREMIUM_ONLY');
  });

  it('deleteReminder', async () => {
    await reminders.deleteReminder(reminder.id);
    expect(ids(await reminders.getReminders({ taskId }))).not.toContain(reminder.id);
  });
});
