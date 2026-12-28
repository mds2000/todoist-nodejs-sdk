import type { SyncResourceType } from '../index';
import { expectComplete, ids, onCleanup, tag, todoist } from './helpers';

const { sync } = todoist;

const ALL: SyncResourceType[] = ['tasks', 'projects', 'sections', 'labels', 'comments', 'reminders', 'filters', 'user'];

describe('sync', () => {
  let syncToken: string;
  let created: Record<string, string>;
  const id = (tempId: string) => created[tempId]!;
  const readChanges = async () => {
    const changes = await sync.read({ resourceTypes: ALL, syncToken });
    syncToken = changes.syncToken;
    return changes;
  };

  beforeAll(async () => {
    const full = await sync.read({ resourceTypes: ALL });
    syncToken = full.syncToken;
    expect(full.fullSync).toBe(true);
    expect(full.user?.id).toBe(process.env.TODOIST_E2E_USER_ID);

    const result = await sync.write([
      { type: 'project_add', tempId: 'project', args: { name: `${tag} sync` } },
      { type: 'section_add', tempId: 'section', args: { name: 's', projectId: 'project' } },
      { type: 'label_add', tempId: 'label', args: { name: `${tag}_label` } },
      { type: 'filter_add', tempId: 'filter', args: { name: `${tag} filter`, query: 'today | overdue' } },
      {
        type: 'item_add',
        tempId: 'task',
        args: {
          content: `${tag} task & 100% + ñ`,
          projectId: 'project',
          sectionId: 'section',
          labels: [`${tag}_label`],
          priority: 4,
          due: { string: 'tomorrow at 9am', lang: 'en' },
        },
      },
      { type: 'item_add', tempId: 'subtask', args: { content: `${tag} subtask`, parentId: 'task' } },
      { type: 'note_add', tempId: 'comment', args: { itemId: 'task', content: 'on the task' } },
      { type: 'note_add', tempId: 'projectComment', args: { projectId: 'project', content: 'on the project' } },
      // Every plan includes reminders at the due time.
      { type: 'reminder_add', tempId: 'reminder', args: { itemId: 'task', type: 'relative', minuteOffset: 0 } },
      // Without `tempId`: the SDK adds one, because Todoist requires it.
      { type: 'item_add', args: { content: `${tag} no temporary ID`, projectId: 'project' } },
    ]);
    created = result.tempIdMapping;
    if (created.project) onCleanup(() => todoist.projects.deleteProject(created.project!));
    if (created.label) onCleanup(() => todoist.labels.deleteLabel(created.label!));
    if (created.filter) onCleanup(() => todoist.filters.deleteFilter(created.filter!));
    expect(result.results.flatMap(({ type, error }) => (error ? [`${type}: ${error.message}`] : []))).toEqual([]);
  });

  it('write returns the IDs of the caller', () => {
    expect(Object.keys(created).sort()).toEqual(
      ['comment', 'filter', 'label', 'project', 'projectComment', 'reminder', 'section', 'subtask', 'task'].sort(),
    );
  });

  it('read returns only the changes, with the same objects as the other methods', async () => {
    const changes = await readChanges();
    expect(changes.fullSync).toBe(false);

    const task = changes.tasks.find((item) => item.id === id('task'));
    expect(task).toEqual(await todoist.tasks.getTaskById(id('task')));
    expect(task).toMatchObject({
      content: `${tag} task & 100% + ñ`,
      projectId: id('project'),
      sectionId: id('section'),
      priority: 4,
    });
    expect(changes.tasks.find((item) => item.id === id('subtask'))?.parentId).toBe(id('task'));
    expect(ids(changes.projects)).toContain(id('project'));
    expect(ids(changes.sections)).toContain(id('section'));
    expect(ids(changes.labels)).toContain(id('label'));
    expect(ids(changes.reminders)).toContain(id('reminder'));

    const comment = (tempId: string) => changes.comments.find((item) => item.id === id(tempId));
    expect(comment('comment')).toMatchObject({ taskId: id('task'), projectId: null });
    expect(comment('projectComment')).toMatchObject({ taskId: null, projectId: id('project') });

    const filter = changes.filters.find((item) => item.id === id('filter'));
    expectComplete(filter!);
    expect(filter?.query).toBe('today | overdue');
  });

  it('write reports the commands that fail and applies the others', async () => {
    const result = await sync.write([
      { type: 'item_update', args: { id: id('task'), content: `${tag} renamed`, labels: [], due: null } },
      { type: 'filter_update', args: { id: '1', name: 'x' } },
      { type: 'not_a_command', args: {} },
      { type: 'section_update', args: { id: id('section'), name: 'renamed' } },
    ]);

    expect(result.ok).toBe(false);
    expect(result.results.map(({ ok }) => ok)).toEqual([true, false, false, true]);
    expect(await todoist.tasks.getTaskById(id('task'))).toMatchObject({
      content: `${tag} renamed`,
      labels: [],
      due: null,
    });
    expect((await todoist.sections.getSectionById(id('section'))).name).toBe('renamed');
  });

  it('read marks what was deleted', async () => {
    await readChanges();
    const result = await sync.write([
      { type: 'item_delete', args: { id: id('subtask') } },
      { type: 'label_delete', args: { id: id('label') } },
      { type: 'filter_delete', args: { id: id('filter') } },
    ]);
    expect(result.ok).toBe(true);

    const changes = await readChanges();
    const isDeleted = (list: { id: string; isDeleted: boolean }[], tempId: string) =>
      list.find((item) => item.id === id(tempId))?.isDeleted;
    expect(isDeleted(changes.tasks, 'subtask')).toBe(true);
    expect(isDeleted(changes.labels, 'label')).toBe(true);
    expect(isDeleted(changes.filters, 'filter')).toBe(true);
  });
});
