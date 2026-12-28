import type { Project, Section, Task } from '../index';
import {
  createProject,
  date,
  dateTime,
  eventually,
  expectComplete,
  expectStatus,
  ids,
  itWithoutPlan,
  itWithPlan,
  onCleanup,
  tag,
  todoist,
} from './helpers';

const { tasks } = todoist;

describe('tasks', () => {
  let project: Project;
  let section: Section;
  let task: Task;
  let subtask: Task;

  beforeAll(async () => {
    project = await createProject('tasks');
    section = await todoist.sections.createSection({ name: 's', projectId: project.id });
    task = await tasks.createTask({
      content: `${tag} task`,
      description: 'd',
      projectId: project.id,
      labels: [tag],
      priority: 4,
      dueString: 'tomorrow at 9am',
    });
    subtask = await tasks.createTask({ content: `${tag} subtask`, parentId: task.id });
  });

  it('createTask sends every field', () => {
    expectComplete(task);
    expect(task).toMatchObject({
      content: `${tag} task`,
      description: 'd',
      projectId: project.id,
      labels: [tag],
      priority: 4,
      checked: false,
    });
    expect(task.due?.date).toContain('T');
    expect(subtask).toMatchObject({ parentId: task.id, projectId: project.id });
  });

  it('getTaskById, getTasks and getTasksPage return them', async () => {
    const both = [task.id, subtask.id].sort();
    expect((await tasks.getTaskById(task.id)).id).toBe(task.id);
    expect(ids(await tasks.getTasks({ projectId: project.id })).sort()).toEqual(both);
    expect(ids(await tasks.getTasks({ parentId: task.id }))).toEqual([subtask.id]);
    expect(ids(await tasks.getTasks({ label: tag }))).toEqual([task.id]);
    expect(ids(await tasks.getTasks({ ids: [subtask.id] }))).toEqual([subtask.id]);

    const first = await tasks.getTasksPage({ projectId: project.id, limit: 1 });
    const second = await tasks.getTasksPage({ projectId: project.id, limit: 1, cursor: first.nextCursor! });
    expect(ids([...first.results, ...second.results]).sort()).toEqual(both);
  });

  it('getTasksByFilter and getTasksByFilterPage run a query', async () => {
    const query = `search: ${tag}`;
    const found = await eventually(
      () => tasks.getTasksByFilter({ query }),
      (results) => results.length === 2,
    );
    expect(ids(found).sort()).toEqual([task.id, subtask.id].sort());

    const page = await tasks.getTasksByFilterPage({ query, limit: 1 });
    expect(page.results).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));
    await expectStatus(tasks.getTasksByFilter({ query: '((' }), 400);
  });

  it('updateTask sends empty values and null, and keeps the rest', async () => {
    const updated = await tasks.updateTask({
      taskId: task.id,
      description: '',
      labels: [],
      priority: 1,
      assigneeId: null,
      duration: null,
      durationUnit: null,
    });

    expect(updated).toMatchObject({
      content: `${tag} task`,
      description: '',
      labels: [],
      priority: 1,
      responsibleUid: null,
      duration: null,
    });
    expect(updated.due?.date).toBe(task.due?.date);
  });

  itWithPlan('durations', 'duration is saved', async () => {
    const updated = await tasks.updateTask({ taskId: task.id, duration: 30, durationUnit: 'minute' });
    expect(updated.duration).toEqual({ amount: 30, unit: 'minute' });
  });

  itWithoutPlan('durations', 'createTask ignores duration, without an error', async () => {
    const created = await tasks.createTask({
      content: `${tag} duration`,
      projectId: project.id,
      dueString: 'tomorrow at 9am',
      duration: 30,
      durationUnit: 'minute',
    });
    expect(created.duration).toBeNull();
    await tasks.deleteTask(created.id);
  });

  itWithPlan('deadlines', 'deadlineDate is saved, kept when omitted and removed with null', async () => {
    const taskId = task.id;
    expect((await tasks.updateTask({ taskId, deadlineDate: date(5) })).deadline?.date).toBe(date(5));
    expect((await tasks.updateTask({ taskId, priority: 2 })).deadline?.date).toBe(date(5));
    expect((await tasks.updateTask({ taskId, deadlineDate: null })).deadline).toBeNull();
  });

  itWithoutPlan('deadlines', 'deadlineDate gives 403', async () => {
    await expectStatus(
      tasks.createTask({ content: `${tag} deadline`, projectId: project.id, deadlineDate: date(5) }),
      403,
      'PREMIUM_ONLY',
    );
  });

  it('quickAddTask reads the text, and moveTask moves the task', async () => {
    const quick = await tasks.quickAddTask({ text: `${tag} quick tomorrow p1` });
    onCleanup(() => tasks.deleteTask(quick.id));
    expect(quick).toMatchObject({ content: `${tag} quick`, priority: 4 });
    expect(quick.due).not.toBeNull();

    await tasks.moveTask({ taskId: quick.id, projectId: project.id });
    expect((await tasks.getTaskById(quick.id)).projectId).toBe(project.id);
    await tasks.moveTask({ taskId: quick.id, sectionId: section.id });
    expect(await tasks.getTaskById(quick.id)).toMatchObject({ projectId: project.id, sectionId: section.id });
  });

  it('closeTask, getCompletedTasks, getCompletedTasksPage and reopenTask', async () => {
    const range = {
      sortBy: 'completionDate' as const,
      projectId: project.id,
      since: dateTime(-1),
      until: dateTime(1),
    };
    // It also completes the subtask.
    await tasks.closeTask(task.id);

    const done = await eventually(
      () => tasks.getCompletedTasks(range),
      (results) => results.length === 2,
    );
    expect(ids(done).sort()).toEqual([task.id, subtask.id].sort());
    for (const { completedAt } of done) expect(Date.parse(completedAt)).not.toBeNaN();

    const page = await tasks.getCompletedTasksPage({ ...range, limit: 1 });
    expect(page.results).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));

    await tasks.reopenTask(task.id);
    expect((await tasks.getTaskById(task.id)).checked).toBe(false);
  });

  it('an ID cannot reach another endpoint', async () => {
    await expect(tasks.getTaskById(`../projects/${project.id}`)).rejects.toMatchObject({ name: 'TodoistError' });
  });

  it('deleteTask', async () => {
    await tasks.deleteTask(task.id);
    expect(ids(await tasks.getTasks({ projectId: project.id }))).not.toContain(task.id);
  });
});
