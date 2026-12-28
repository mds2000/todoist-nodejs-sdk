import { TodoistError, type AttachFileRequest, type Comment } from '../types';
import { validateCommentParent, validateFilters } from '../validation';
import type { createCommentsResource } from './comments';
import type { createUploadsResource } from './uploads';

interface HelperResources {
  comments: ReturnType<typeof createCommentsResource>;
  uploads: ReturnType<typeof createUploadsResource>;
}

/** Methods that make several requests. They only use the public methods of the other resources. */
export const createHelpersResource = ({ comments, uploads }: HelperResources) => ({
  /**
   * Uploads a file, adds it to a task or a project as a new comment, and returns the comment. Needs exactly one of
   * `taskId` and `projectId`. Makes 2 requests.
   *
   * If Todoist rejects the comment, the uploaded file is deleted, with one more request. It is kept when there is no
   * response or the `status` is 500 or more, because the comment may exist: check before you retry.
   *
   * The upload limits are those of the user's plan. With the `projectId` of a workspace project, those of the
   * workspace.
   *
   * @throws {TodoistError} When `file` or `fileName` is missing or not valid, `content` is empty, or `taskId` and
   * `projectId` are both missing or both set. With `status` when Todoist rejects the file or the comment: for example,
   * when the task does not exist.
   *
   * @example
   * const comment = await todoist.helpers.attachFile({
   *   taskId: 'task-id',
   *   file: await readFile('agenda.pdf'), // from 'node:fs/promises'
   *   fileName: 'agenda.pdf',
   *   fileType: 'application/pdf',
   *   content: 'The agenda',
   * });
   */
  attachFile: async (request: AttachFileRequest): Promise<Comment> => {
    // Everything is checked before the upload, so that a wrong request does not leave a file behind.
    validateCommentParent(request, 'attachFile');
    validateFilters(request, ['content'], 'attachFile');

    const { file, fileName, fileType, content = fileName, uidsToNotify, taskId, projectId } = request;
    const attachment = await uploads.uploadFile({ file, fileName, fileType, projectId });
    try {
      return await comments.createComment({
        ...(taskId !== undefined ? { taskId } : { projectId: projectId! }),
        content,
        attachment,
        uidsToNotify,
      });
    } catch (error) {
      const status = error instanceof TodoistError ? error.status : undefined;
      if (status !== undefined && status < 500) {
        // The error of the comment is the one that matters.
        await uploads.deleteUpload(attachment.fileUrl).catch(() => undefined);
      }
      throw error;
    }
  },
});
