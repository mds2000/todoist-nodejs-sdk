import type { Label } from '../index';
import { createProject, eventually, expectComplete, expectStatus, ids, onCleanup, tag, todoist } from './helpers';

const { labels, tasks } = todoist;

describe('labels', () => {
  let label: Label;

  beforeAll(async () => {
    label = await labels.createLabel({ name: tag, color: 'berry_red', isFavorite: true });
    onCleanup(() => labels.deleteLabel(label.id));
  });

  it('createLabel sends every field', () => {
    expectComplete(label);
    expect(label).toMatchObject({ name: tag, color: 'berry_red', isFavorite: true });
  });

  it('getLabelById, getLabels and getLabelsPage return it', async () => {
    expect((await labels.getLabelById(label.id)).name).toBe(tag);
    expect(ids(await labels.getLabels())).toContain(label.id);
    expect((await labels.getLabelsPage({ limit: 1 })).results).toHaveLength(1);
  });

  it('searchLabels and searchLabelsPage find it by name', async () => {
    const found = await eventually(
      () => labels.searchLabels({ query: tag }),
      (results) => results.length > 0,
    );
    expect(ids(found)).toEqual([label.id]);
    expect(ids((await labels.searchLabelsPage({ query: tag, limit: 1 })).results)).toEqual([label.id]);
  });

  it('updateLabel sends false, and keeps the rest', async () => {
    const updated = await labels.updateLabel({ labelId: label.id, isFavorite: false });
    expect(updated).toMatchObject({ name: tag, color: 'berry_red', isFavorite: false });
  });

  it('deleteLabel', async () => {
    await labels.deleteLabel(label.id);
    await expectStatus(labels.getLabelById(label.id), 404);
  });

  describe('shared', () => {
    const name = (suffix: string) => `${tag}_${suffix}`;
    let taskId: string;
    const taskLabels = async () => (await tasks.getTaskById(taskId)).labels.sort();

    beforeAll(async () => {
      const project = await createProject('labels');
      const personal = await labels.createLabel({ name: name('personal') });
      onCleanup(() => labels.deleteLabel(personal.id));
      const task = await tasks.createTask({
        content: tag,
        projectId: project.id,
        labels: ['personal', 'other', 'shared'].map(name),
      });
      taskId = task.id;
    });

    it('getSharedLabels and getSharedLabelsPage return the names on tasks', async () => {
      const all = await eventually(
        () => labels.getSharedLabels(),
        (names) => names.includes(name('shared')),
      );
      expect(all).toEqual(expect.arrayContaining(['personal', 'other', 'shared'].map(name)));

      const notPersonal = await labels.getSharedLabels({ omitPersonal: true });
      expect(notPersonal).toContain(name('shared'));
      expect(notPersonal).not.toContain(name('personal'));

      const page = await labels.getSharedLabelsPage({ limit: 1 });
      expect(page.results).toEqual([expect.any(String)]);
      expect(page.nextCursor).toEqual(expect.any(String));
    });

    it('renameSharedLabel renames it on the task', async () => {
      await labels.renameSharedLabel({ name: name('shared'), newName: name('renamed') });

      const expected = ['other', 'personal', 'renamed'].map(name);
      const renamed = await eventually(taskLabels, (names) => names.includes(name('renamed')));
      expect(renamed).toEqual(expected);
    });

    it('removeSharedLabel takes it off the task', async () => {
      await labels.removeSharedLabel(name('renamed'));

      const removed = await eventually(taskLabels, (names) => !names.includes(name('renamed')));
      expect(removed).toEqual(['other', 'personal'].map(name));
    });
  });
});
