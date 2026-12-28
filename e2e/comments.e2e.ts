import type { Comment, CommentParent } from '../index';
import { createProject, expectComplete, ids, tag, todoist } from './helpers';

const { comments } = todoist;

describe('comments', () => {
  let projectId: string;
  let taskId: string;
  let one: Comment;
  let two: Comment;

  beforeAll(async () => {
    projectId = (await createProject('comments')).id;
    taskId = (await todoist.tasks.createTask({ content: tag, projectId })).id;
    one = await comments.createComment({ taskId, content: 'first **comment**' });
    two = await comments.createComment({ taskId, content: 'second' });
  });

  it('createComment on a task', () => {
    expectComplete(one);
    expect(one).toMatchObject({ content: 'first **comment**', fileAttachment: null, isDeleted: false });
  });

  it('createComment on a project, with an attachment', async () => {
    const parent: CommentParent = { projectId };
    const created = await comments.createComment({
      ...parent,
      content: 'with a file',
      attachment: {
        fileName: 'a.pdf',
        fileType: 'application/pdf',
        fileUrl: 'https://example.com/a.pdf',
        resourceType: 'file',
      },
    });

    expect(created.fileAttachment).toMatchObject({ fileName: 'a.pdf', fileUrl: 'https://example.com/a.pdf' });
    expect(ids(await comments.getComments(parent))).toEqual([created.id]);
  });

  it('getCommentById, getComments and getCommentsPage return them', async () => {
    expect((await comments.getCommentById(one.id)).content).toBe(one.content);
    expect(ids(await comments.getComments({ taskId })).sort()).toEqual([one.id, two.id].sort());

    const first = await comments.getCommentsPage({ taskId, limit: 1 });
    const second = await comments.getCommentsPage({ taskId, limit: 1, cursor: first.nextCursor! });
    expect(ids([...first.results, ...second.results]).sort()).toEqual([one.id, two.id].sort());
  });

  it('updateComment', async () => {
    expect((await comments.updateComment({ commentId: one.id, content: 'edited' })).content).toBe('edited');
  });

  it('deleteComment', async () => {
    await comments.deleteComment(one.id);
    expect(ids(await comments.getComments({ taskId }))).toEqual([two.id]);
    // Todoist still returns it by its ID.
    expect((await comments.getCommentById(one.id)).isDeleted).toBe(true);
  });
});
