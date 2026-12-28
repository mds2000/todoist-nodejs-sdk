import { createProject, expectStatus, ids, tag, todoist } from './helpers';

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
});
