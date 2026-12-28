import { flattenTaskTree, TASKS_PER_REQUEST, toItemAddArgs, validateTaskTree, type TaskEntry } from '../task-tree';
import {
  TodoistError,
  type AttachFileRequest,
  type Comment,
  type CreateTaskTreeRequest,
  type CreateTaskTreeResult,
} from '../types';
import { validateCommentParent, validateFilters } from '../validation';
import type { createCommentsResource } from './comments';
import type { createSectionsResource } from './sections';
import type { createSyncResource } from './sync';
import type { createUploadsResource } from './uploads';

interface HelperResources {
  comments: ReturnType<typeof createCommentsResource>;
  sections: ReturnType<typeof createSectionsResource>;
  sync: ReturnType<typeof createSyncResource>;
  uploads: ReturnType<typeof createUploadsResource>;
}

/** Methods that make several requests. They only use the public methods of the other resources. */
export const createHelpersResource = ({ comments, sections, sync, uploads }: HelperResources) => ({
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
  /**
   * Creates tasks with nested subtasks, in the given order, and returns their IDs in a tree of the same shape. Each level
   * of subtasks takes 1 request for every 50 tasks. It makes 1 more to find the project when there is a `sectionId`
   * without a `projectId`.
   *
   * **A task that fails does not throw**: check `ok`, and the `error` of each task. Its subtasks are not created, and
   * the other tasks are. When a request after the first one fails, its tasks and the ones that were not sent yet have
   * an `error`. If that error has no `status`, or it is 500 or more, some tasks of that request may exist.
   *
   * @throws {TodoistError} When there are no tasks, a task has no `content` or has fields that cannot go together, or an
   * ID is empty. With `status` when the section does not exist or Todoist rejects the whole first request.
   *
   * @example
   * const { ok, tasks } = await todoist.helpers.createTaskTree({
   *   projectId: 'project-id',
   *   tasks: [
   *     {
   *       content: 'Trip',
   *       subtasks: [{ content: 'Book flights', priority: 4 }, { content: 'Pack', dueString: 'friday' }],
   *     },
   *   ],
   * });
   */
  createTaskTree: async (request: CreateTaskTreeRequest): Promise<CreateTaskTreeResult> => {
    const entries = flattenTaskTree(request?.tasks ?? []);
    validateTaskTree(entries, 'createTaskTree');
    validateFilters(request, ['projectId', 'sectionId', 'parentId'], 'createTaskTree');

    const { sectionId, parentId } = request;
    // `item_add` uses the Inbox when there is no project, even with a section.
    const projectId =
      request.projectId ?? (sectionId && !parentId ? (await sections.getSectionById(sectionId)).projectId : undefined);

    const toCommand = ({ task, tempId, parent }: TaskEntry) => ({
      type: 'item_add' as const,
      tempId,
      args: {
        ...toItemAddArgs(task),
        ...(parent ? { parentId: parent.result.id! } : { projectId, sectionId, parentId }),
      },
    });

    // A task is never in the same request as its parent: if the parent fails, Todoist creates the subtask without it.
    const pending = [...entries];
    let isFirst = true;
    while (pending.length > 0) {
      const { level } = pending[0]!;
      const batch: TaskEntry[] = [];
      while (pending[0]?.level === level && batch.length < TASKS_PER_REQUEST) {
        const entry = pending.shift()!;
        if (entry.parent?.result.error) {
          entry.result.error = new TodoistError('Not created, because its parent task was not created');
        } else {
          batch.push(entry);
        }
      }
      if (batch.length === 0) continue;

      try {
        const { results, tempIdMapping } = await sync.write(batch.map(toCommand));
        batch.forEach(({ tempId, result }, index) => {
          result.id = tempIdMapping[tempId] ?? null;
          const error =
            results[index]?.error ??
            (result.id ? undefined : new TodoistError('Todoist did not return the ID of the task'));
          if (error) result.error = error;
        });
      } catch (error) {
        if (isFirst || !(error instanceof TodoistError)) throw error;
        // Throwing would hide the IDs of the tasks that already exist.
        for (const { result } of batch) result.error = error;
        for (const { result } of pending) {
          result.error = new TodoistError('Not sent, because an earlier request failed');
        }
        break;
      }
      isFirst = false;
    }

    return {
      ok: entries.every(({ result }) => !result.error),
      tasks: entries.filter(({ parent }) => !parent).map(({ result }) => result),
    };
  },
});
