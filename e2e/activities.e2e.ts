import type { ActivityEvent } from '../index';
import { createProject, date, dateTime, eventually, expectComplete, tag, todoist } from './helpers';

const { activities, tasks } = todoist;

describe('activities', () => {
  const range = { dateFrom: dateTime(-1), dateTo: dateTime(1) };
  let projectId: string;
  let taskId: string;
  let events: ActivityEvent[];

  // Todoist can take many seconds to log the events, so this waits longer than the other tests.
  beforeAll(async () => {
    projectId = (await createProject('activities')).id;
    taskId = (await tasks.createTask({ content: `${tag} log`, projectId })).id;
    await tasks.updateTask({ taskId, content: `${tag} log 2`, dueDate: date(3) });
    await todoist.comments.createComment({ taskId, content: 'c' });
    await tasks.closeTask(taskId);

    const has = (list: ActivityEvent[], objectType: string, eventType: string) =>
      list.some((event) => event.objectType === objectType && event.eventType === eventType);
    events = await eventually(
      () => activities.getActivities({ parentProjectId: projectId, ...range }),
      (list) => has(list, 'task', 'completed') && has(list, 'comment', 'added'),
      90_000,
    );
  }, 120_000);

  it('getActivities returns the events of a project', () => {
    for (const event of events) expectComplete(event);
    expect(events.map(({ objectType, eventType }) => `${objectType}:${eventType}`)).toEqual(
      expect.arrayContaining(['project:added', 'task:added', 'task:updated', 'task:completed', 'comment:added']),
    );
    expect(events.find(({ objectType }) => objectType === 'comment')?.parentTaskId).toBe(taskId);
  });

  it('filters by object, type and user', async () => {
    const ofTask = await activities.getActivities({ objectType: 'task', objectId: taskId, ...range });
    expect(ofTask.length).toBeGreaterThan(0);
    expect(ofTask.every(({ objectId }) => objectId === taskId)).toBe(true);

    const notTasks = await activities.getActivities({ parentProjectId: projectId, objectType: '!task', ...range });
    expect(notTasks.length).toBeGreaterThan(0);
    expect(notTasks.some(({ objectType }) => objectType === 'task')).toBe(false);

    const several = await activities.getActivities({
      parentProjectId: [projectId],
      objectEventTypes: [{ objectType: 'task', eventType: 'completed' }, { objectType: 'comment' }],
      ...range,
    });
    expect(several.map(({ objectType, eventType }) => `${objectType}:${eventType}`).sort()).toEqual([
      'comment:added',
      'task:completed',
    ]);

    const initiatorId = process.env.TODOIST_E2E_USER_ID!;
    const mine = await activities.getActivities({ parentProjectId: projectId, initiatorId, ...range });
    expect(mine.length).toBeGreaterThan(0);
  });

  it('getActivitiesPage goes from one page to the next', async () => {
    const filters = { parentProjectId: projectId, ...range, limit: 1 };
    const first = await activities.getActivitiesPage(filters);
    const second = await activities.getActivitiesPage({ ...filters, cursor: first.nextCursor! });

    expect(first.results).toHaveLength(1);
    expect(second.results).toHaveLength(1);
    expect(second.results[0]?.id).not.toBe(first.results[0]?.id);
  });
});
