import { HttpClient, Method, pathId, resources } from '../http';
import { mapComment, toRawFileAttachment } from '../mappers/comments';
import { mapPage } from '../mappers/common';
import { collectAllPages } from '../pagination';
import type { BodyKeys, JsonResponse, RawComment, RawPage } from '../raw';
import {
  TodoistError,
  type Comment,
  type CommentParent,
  type CreateCommentRequest,
  type GetCommentsPageRequest,
  type GetCommentsRequest,
  type Paginated,
  type UpdateCommentRequest,
} from '../types';

const validateParent = (request: CommentParent | undefined, method: string): void => {
  const given = [request?.taskId, request?.projectId].filter((id) => id !== undefined && id !== null);
  if (given.length !== 1 || !given[0]) {
    throw new TodoistError(`exactly one of taskId or projectId is required to ${method}`);
  }
};

export const createCommentsResource = (http: HttpClient) => {
  const comments = {
    /**
     * Returns every comment of a task or a project (all pages), or at most `limit` comments. Needs exactly one of
     * `taskId` and `projectId`. Use `getCommentsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `taskId` and `projectId` are both missing or both set, or `limit` is not a positive
     * integer.
     *
     * @example
     * const comments = await todoist.comments.getComments({ taskId: 'task-id' });
     */
    getComments: async (request: GetCommentsRequest): Promise<Comment[]> => {
      validateParent(request, 'getComments');
      const { limit: maxResults, ...parent } = request;
      return collectAllPages((cursor, limit) => comments.getCommentsPage({ ...parent, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the comments of a task or a project. Needs exactly one of `taskId` and `projectId`. For the
     * next page, pass `nextCursor` back as `cursor` with the same ID, until it is `null`. `limit` is the page size: 50
     * by default, 200 at most.
     *
     * @throws {TodoistError} When `taskId` and `projectId` are both missing or both set. With `status` 400 when
     * `cursor` or `limit` is not valid.
     *
     * @example
     * const { results, nextCursor } = await todoist.comments.getCommentsPage({ projectId: 'project-id', limit: 20 });
     */
    getCommentsPage: async (request: GetCommentsPageRequest): Promise<Paginated<Comment>> => {
      validateParent(request, 'getCommentsPage');

      const response = await http.callTodoistApi<RawPage<RawComment>>({
        resource: resources.comments,
        method: Method.Get,
        query: {
          task_id: request.taskId,
          project_id: request.projectId,
          cursor: request.cursor,
          limit: request.limit,
        },
      });
      return mapPage(response, mapComment);
    },
    /**
     * Returns one comment. A deleted comment is still returned, with `isDeleted: true`.
     *
     * @throws {TodoistError} When `commentId` is missing. With `status` 404 when the comment does not exist.
     */
    getCommentById: async (commentId: string): Promise<Comment> => {
      if (!commentId) {
        throw new TodoistError('commentId is required to getCommentById');
      }

      const response = await http.callTodoistApi<RawComment>({
        resource: `${resources.comments}/${pathId(commentId)}`,
        method: Method.Get,
      });
      return mapComment(response);
    },
    /**
     * Adds a comment to a task or a project and returns it. Needs exactly one of `taskId` and `projectId`. The user's
     * plan decides whether comments are available.
     *
     * To attach a file, pass the result of `uploads.uploadFile` as `attachment`.
     *
     * @throws {TodoistError} When `content` is missing, or `taskId` and `projectId` are both missing or both set. With
     * `status` when Todoist rejects the comment: for example, when the user's plan does not include comments.
     *
     * @example
     * const comment = await todoist.comments.createComment({
     *   taskId: 'task-id',
     *   content: 'See the **agenda**',
     *   attachment: { fileName: 'agenda.pdf', fileType: 'application/pdf', fileUrl: 'https://example.com/agenda.pdf' },
     * });
     */
    createComment: async (request: CreateCommentRequest): Promise<Comment> => {
      validateParent(request, 'createComment');
      if (!request.content) {
        throw new TodoistError('content is required to createComment');
      }

      const response = await http.callTodoistApi<RawComment>({
        resource: resources.comments,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          content: request.content,
          task_id: request.taskId,
          project_id: request.projectId,
          attachment: request.attachment && toRawFileAttachment(request.attachment),
          uids_to_notify: request.uidsToNotify,
        } satisfies BodyKeys<'create_comment_api_v1_comments_post'>,
      });
      return mapComment(response);
    },
    /**
     * Replaces the text of a comment and returns it.
     *
     * @throws {TodoistError} When `commentId` or `content` is missing, or Todoist reports that nothing changed. With
     * `status` 404 when the comment does not exist.
     *
     * @example
     * const comment = await todoist.comments.updateComment({ commentId: 'comment-id', content: 'New text' });
     */
    updateComment: async (request: UpdateCommentRequest): Promise<Comment> => {
      if (!request.commentId) {
        throw new TodoistError('commentId is required to updateComment');
      }
      if (!request.content) {
        throw new TodoistError('content is required to updateComment');
      }

      const response = await http.callTodoistApi<JsonResponse<'update_comment_api_v1_comments__comment_id__post'>>({
        resource: `${resources.comments}/${pathId(request.commentId)}`,
        method: Method.Post,
        body: {
          content: request.content,
        } satisfies BodyKeys<'update_comment_api_v1_comments__comment_id__post'>,
      });
      // The API skips the update when `content` is empty. That is rejected above, so `null` is not expected here.
      if (response === null) {
        throw new TodoistError('Todoist did not update the comment');
      }
      return mapComment(response);
    },
    /**
     * Deletes a comment. The task or project it belongs to is kept.
     *
     * @throws {TodoistError} When `commentId` is missing. With `status` 404 when the comment does not exist.
     */
    deleteComment: async (commentId: string): Promise<void> => {
      if (!commentId) {
        throw new TodoistError('commentId is required to deleteComment');
      }

      await http.callTodoistApi({
        resource: `${resources.comments}/${pathId(commentId)}`,
        method: Method.Delete,
      });
    },
  };
  return comments;
};
