import { Todoist, type ExportedTask, type GetAttachmentsRequest, type Task } from '../index';
import { createProject, date, expectStatus, ids, itWithoutPlan, tag, todoist, workspaceId } from './helpers';

const { helpers } = todoist;

describe('helpers', () => {
  let projectId: string;
  let taskId: string;

  beforeAll(async () => {
    projectId = (await createProject('helpers')).id;
    taskId = (await todoist.tasks.createTask({ content: tag, projectId })).id;
  });

  it('attachFile adds the file to a task and to a project', async () => {
    const file = Buffer.from('hola');

    const onTask = await helpers.attachFile({ taskId, file, fileName: `${tag}.txt`, content: 'on the task' });
    expect(onTask).toMatchObject({ content: 'on the task', fileAttachment: { fileUrl: expect.any(String) } });
    expect(ids(await todoist.comments.getComments({ taskId }))).toEqual([onTask.id]);

    const onProject = await helpers.attachFile({ projectId, file, fileName: `${tag}.txt` });
    expect(onProject).toMatchObject({ content: `${tag}.txt`, fileAttachment: { fileUrl: expect.any(String) } });
    expect(ids(await todoist.comments.getComments({ projectId }))).toEqual([onProject.id]);
  });

  it('attachFile with a task that does not exist', async () => {
    const task = await todoist.tasks.createTask({ content: tag, projectId });
    await todoist.tasks.deleteTask(task.id);

    await expectStatus(helpers.attachFile({ taskId: task.id, file: Buffer.from('x'), fileName: `${tag}.txt` }), 404);
  });

  describe('createTaskTree', () => {
    const { tasks } = todoist;
    const contents = (list: Task[]) => list.map(({ content }) => content);

    it('creates the tree in a section, in order', async () => {
      const section = await todoist.sections.createSection({ name: 's', projectId });

      const { ok, tasks: created } = await helpers.createTaskTree({
        sectionId: section.id,
        tasks: [
          { content: 'c', subtasks: [{ content: 'c2', subtasks: [{ content: 'c21' }] }, { content: 'c1' }] },
          { content: 'a' },
        ],
      });

      expect(ok).toBe(true);
      const [c, a] = created;
      const c2 = c?.subtasks[0];
      const inSection = await tasks.getTasks({ sectionId: section.id });
      expect(contents(inSection).sort()).toEqual(['a', 'c', 'c1', 'c2', 'c21']);
      expect(contents(inSection.filter(({ parentId }) => parentId === null))).toEqual(['c', 'a']);
      expect(contents(await tasks.getTasks({ parentId: c!.id! }))).toEqual(['c2', 'c1']);
      expect(contents(await tasks.getTasks({ parentId: c2!.id! }))).toEqual(['c21']);
      expect(await tasks.getTaskById(a!.id!)).toMatchObject({ projectId, sectionId: section.id });
    });

    it.each([
      ['dueDatetime', { dueDatetime: `${date(3)}T12:00:00Z` }],
      ['dueDate', { dueDate: date(3) }],
      ['dueString', { dueString: 'tomorrow at 9am', dueLang: 'en' }],
    ])('creates the same task as createTask, with %s', async (_name, due) => {
      // The label in the content is read by both.
      const task = { content: `same @${tag}`, description: 'd', labels: [`${tag}_2`], priority: 3, ...due };
      const expected = await tasks.createTask({ ...task, projectId });

      const { tasks: created } = await helpers.createTaskTree({ projectId, tasks: [task] });

      expect(created).toEqual([{ id: expect.any(String), content: task.content, subtasks: [] }]);
      const actual = await tasks.getTaskById(created[0]!.id!);
      const fields = ({ content, description, labels, priority, due, projectId }: Task) => ({
        content,
        description,
        labels: [...labels].sort(),
        priority,
        // `string` is the text of the date, and each one writes it in its own way.
        due: due && { ...due, string: undefined },
        projectId,
      });
      expect(fields(actual)).toEqual(fields(expected));
    });

    itWithoutPlan('durations', 'ignores duration, like createTask', async () => {
      const task = { content: 'duration', dueString: 'tomorrow at 9am', duration: 30, durationUnit: 'minute' as const };
      const { tasks: created } = await helpers.createTaskTree({ projectId, tasks: [task] });

      expect(created[0]?.error).toBeUndefined();
      expect((await tasks.getTaskById(created[0]!.id!)).duration).toBeNull();
    });

    it('does not create the subtasks of a task that fails', async () => {
      const { ok, tasks: created } = await helpers.createTaskTree({
        projectId,
        tasks: [
          { content: `${tag} bad`, dueDate: 'not-a-date', subtasks: [{ content: `${tag} orphan` }] },
          { content: `${tag} good` },
        ],
      });

      expect(ok).toBe(false);
      // In any project: it could have ended in the Inbox.
      const all = contents(await tasks.getTasks()).filter((content) => content.startsWith(`${tag} `));
      expect(all).toEqual([`${tag} good`]);
      expect(created[0]).toMatchObject({ id: null, error: { name: 'TodoistError' } });
      expect(created[0]?.subtasks[0]).toMatchObject({ id: null, error: { name: 'TodoistError' } });
    });

    it('creates a level with more than 50 tasks', async () => {
      const subtasks = Array.from({ length: 55 }, (_item, index) => ({ content: String(index) }));
      const { ok, tasks: created } = await helpers.createTaskTree({
        projectId,
        tasks: [{ content: 'many', subtasks }],
      });

      expect(ok).toBe(true);
      expect(contents(await tasks.getTasks({ parentId: created[0]!.id! }))).toEqual(contents(subtasks as Task[]));
    });
  });

  it('exportProject returns what createTaskTree created, with the comments', async () => {
    const root = await createProject('export', { workspaceId });
    const section = await todoist.sections.createSection({ name: 's', projectId: root.id });
    const empty = await todoist.sections.createSection({ name: 'empty', projectId: root.id });
    const inSection = await helpers.createTaskTree({
      sectionId: section.id,
      tasks: [{ content: 'b', subtasks: [{ content: 'b2' }, { content: 'b1' }] }],
    });
    await helpers.createTaskTree({ projectId: root.id, tasks: [{ content: 'c' }, { content: 'a' }] });
    const commented = inSection.tasks[0]!.subtasks[0]!.id!;
    for (const content of ['first', 'second']) await todoist.comments.createComment({ taskId: commented, content });
    await todoist.comments.createComment({ projectId: root.id, content: 'on the project' });

    const result = await helpers.exportProject({ projectId: root.id, includeComments: true });

    type Shape = [string, string[], Shape[]];
    const shape = (list: ExportedTask[]): Shape[] =>
      list.map(({ content, comments, subtasks }) => [content, comments!.map((c) => c.content), shape(subtasks)]);
    expect(result.project.id).toBe(root.id);
    expect(shape(result.tasks)).toEqual([
      ['c', [], []],
      ['a', [], []],
    ]);
    expect(result.sections.map(({ id, tasks }) => [id, shape(tasks)])).toEqual([
      [
        section.id,
        [
          [
            'b',
            [],
            [
              ['b2', ['first', 'second'], []],
              ['b1', [], []],
            ],
          ],
        ],
      ],
      [empty.id, []],
    ]);
    expect(result.comments!.map(({ content }) => content)).toEqual(['on the project']);
  });

  describe('attachments', () => {
    const attach = (parent: { taskId: string } | { projectId: string }, contents: string) =>
      helpers.attachFile({ ...parent, file: Buffer.from(contents), fileName: `${tag}.txt`, fileType: 'text/plain' });

    it('getAttachments finds the files, and downloadAttachment returns their contents', async () => {
      const project = await createProject('attachments', { workspaceId });
      const section = await todoist.sections.createSection({ name: 's', projectId: project.id });
      const { tasks } = await helpers.createTaskTree({
        projectId: project.id,
        sectionId: section.id,
        tasks: [{ content: 'a', subtasks: [{ content: 'a1' }] }],
      });
      const task = { taskId: tasks[0]!.id! };
      const subtask = { taskId: tasks[0]!.subtasks[0]!.id! };
      const outside = { taskId: (await todoist.tasks.createTask({ content: 'b', projectId: project.id })).id };
      await todoist.comments.createComment({ ...task, content: 'without a file' });
      // One at a time, so that their dates follow this order.
      await attach(task, 'on the task');
      await attach(subtask, 'on the subtask');
      await attach(outside, 'outside the section');
      await attach({ projectId: project.id }, 'on the project');

      const contents = async (request: GetAttachmentsRequest) => {
        const found = await helpers.getAttachments(request);
        const files = await Promise.all(found.map(({ attachment }) => helpers.downloadAttachment(attachment)));
        return Promise.all(files.map((file) => file.text()));
      };
      const inSection = ['on the task', 'on the subtask'];
      expect((await contents(task)).sort()).toEqual(['on the task']);
      expect((await contents({ sectionId: section.id })).sort()).toEqual([...inSection].sort());
      expect((await contents({ projectId: project.id })).sort()).toEqual(
        [...inSection, 'outside the section', 'on the project'].sort(),
      );
    });

    it('downloadAttachment fails without a valid token, instead of returning the login page', async () => {
      const { fileAttachment } = await attach({ taskId }, 'private');
      const stranger = new Todoist({ apiKey: 'not-a-token' });

      await expect(stranger.helpers.downloadAttachment(fileAttachment!)).rejects.toMatchObject({
        name: 'TodoistError',
      });
    });

    it('downloadAttachment of a deleted file', async () => {
      const upload = await todoist.uploads.uploadFile({ file: Buffer.from('x'), fileName: `${tag}.txt` });
      const comment = await todoist.comments.createComment({ taskId, content: 'x', attachment: upload });
      await todoist.uploads.deleteUpload(upload.fileUrl);

      await expectStatus(helpers.downloadAttachment(comment.fileAttachment!), 403);
    });
  });
});
