import type { HttpClient } from '../http';
import { buildProjectExport, groupComments, sortByDate } from '../project-export';
import { flattenTaskTree, TASKS_PER_REQUEST, toItemAddArgs, validateTaskTree, type TaskEntry } from '../task-tree';
import {
  TodoistError,
  type AttachFileRequest,
  type Comment,
  type CommentAttachment,
  type CreateTaskTreeRequest,
  type CreateTaskTreeResult,
  type DownloadedFile,
  type ExportedProject,
  type ExportProjectRequest,
  type FileAttachment,
  type GetAttachmentsRequest,
  type SyncComment,
} from '../types';
import { validateAttachmentParent, validateCommentParent, validateFilters } from '../validation';
import type { createCommentsResource } from './comments';
import type { createProjectsResource } from './projects';
import type { createSectionsResource } from './sections';
import type { createSyncResource } from './sync';
import type { createTasksResource } from './tasks';
import type { createUploadsResource } from './uploads';

interface HelperResources {
  comments: ReturnType<typeof createCommentsResource>;
  projects: ReturnType<typeof createProjectsResource>;
  sections: ReturnType<typeof createSectionsResource>;
  sync: ReturnType<typeof createSyncResource>;
  tasks: ReturnType<typeof createTasksResource>;
  uploads: ReturnType<typeof createUploadsResource>;
}

/**
 * Returns every comment of the active tasks and projects of the account. The REST API only lists those of one task or
 * project at a time. A full sync can be out of date in big accounts, so an incremental one follows.
 */
const readComments = async (sync: HelperResources['sync']): Promise<SyncComment[]> => {
  const full = await sync.read({ resourceTypes: ['comments'] });
  const changes = await sync.read({ resourceTypes: ['comments'], syncToken: full.syncToken });
  const comments = new Map([...full.comments, ...changes.comments].map((comment) => [comment.id, comment]));
  return [...comments.values()].filter(({ isDeleted }) => !isDeleted);
};

/**
 * Methods that make several requests. They only use the public methods of the other resources, except the download of a
 * file, which is not part of the API.
 */
export const createHelpersResource = (
  { comments, projects, sections, sync, tasks, uploads }: HelperResources,
  http: HttpClient,
) => ({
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
  /**
   * Returns a project as one object: its sections, and its tasks as a tree. Completed tasks and archived sections are
   * not included. Makes 3 requests, and 1 more for every extra 200 sections or tasks.
   *
   * `includeComments` adds the comments of the project and of its tasks, with 2 more requests to `/sync`. They read the
   * comments of **the whole account**, because the REST API needs one request per task. Todoist allows 100 full syncs
   * per user every 15 minutes, and this makes one.
   *
   * @throws {TodoistError} When `projectId` is missing. With `status` 404 when the project does not exist. If any
   * request fails, nothing is returned.
   *
   * @example
   * const { project, sections, tasks } = await todoist.helpers.exportProject({
   *   projectId: 'project-id',
   *   includeComments: true,
   * });
   * await writeFile('project.json', JSON.stringify({ project, sections, tasks })); // from 'node:fs/promises'
   */
  exportProject: async (request: ExportProjectRequest): Promise<ExportedProject> => {
    const projectId = request?.projectId;
    if (!projectId) {
      throw new TodoistError('projectId is required to exportProject');
    }

    const [project, projectSections, projectTasks] = await Promise.all([
      projects.getProjectById(projectId),
      sections.getSections({ projectId }),
      tasks.getTasks({ projectId }),
    ]);
    // After the others, so that a project that does not exist does not use up a full sync.
    const projectComments = request.includeComments ? groupComments(await readComments(sync)) : undefined;
    return buildProjectExport(project, projectSections, projectTasks, projectComments);
  },
  /**
   * Returns the files attached to the comments of a task, a section or a project, oldest first. Needs exactly one of
   * `taskId`, `sectionId` and `projectId`. To get their contents, use `downloadAttachment`.
   *
   * With `taskId`, it reads only the comments of that task, not those of its subtasks: 1 request for every 200 comments.
   *
   * A section includes all of its active tasks and subtasks, and a project also the comments of the project itself. It
   * makes 1 request for every 200 tasks, and 2 to `/sync` that read the comments of **the whole account**, because the
   * REST API needs one request per task. Todoist allows 100 full syncs per user every 15 minutes, and this makes one.
   *
   * @throws {TodoistError} When `taskId`, `sectionId` and `projectId` are all missing, or more than one is set. If any
   * request fails, nothing is returned.
   *
   * @example
   * const attachments = await todoist.helpers.getAttachments({ projectId: 'project-id' });
   * for (const { attachment, taskId } of attachments) {
   *   console.log(taskId, attachment.fileName, attachment.fileSize);
   * }
   */
  getAttachments: async (request: GetAttachmentsRequest): Promise<CommentAttachment[]> => {
    validateAttachmentParent(request, 'getAttachments');
    const { taskId, sectionId, projectId } = request;

    let found: SyncComment[];
    if (taskId !== undefined) {
      const taskComments = await comments.getComments({ taskId });
      found = taskComments.map((comment) => ({ ...comment, taskId, projectId: null }));
    } else {
      const parentTasks = await tasks.getTasks(sectionId !== undefined ? { sectionId } : { projectId });
      const taskIds = new Set(parentTasks.map(({ id }) => id));
      // An empty section has no comments, so it does not use up a full sync.
      const all = projectId === undefined && taskIds.size === 0 ? [] : await readComments(sync);
      found = all.filter((comment) =>
        comment.taskId ? taskIds.has(comment.taskId) : projectId !== undefined && comment.projectId === projectId,
      );
    }

    return sortByDate(found).flatMap(({ id, fileAttachment, taskId, projectId, postedAt }) =>
      // Some attachments are not files, and have no `fileUrl`.
      fileAttachment?.fileUrl
        ? [
            {
              attachment: { ...fileAttachment, fileUrl: fileAttachment.fileUrl },
              commentId: id,
              taskId,
              projectId,
              postedAt,
            },
          ]
        : [],
    );
  },
  /**
   * Downloads the file of a comment and returns its contents as a `Blob`, held in memory: check `fileSize` first if it
   * can be large. Makes 1 request, and follows up to 5 redirects.
   *
   * **It does not work in browsers** with files uploaded to Todoist, because their server does not allow it (CORS).
   *
   * An attachment can also be a URL of any other server, chosen by whoever wrote the comment. The API token is never
   * sent there, but in a server of your own, check the URL first if you do not trust the author.
   *
   * @param attachment One from `getAttachments`, or the `fileAttachment` of a comment.
   *
   * @throws {TodoistError} When the attachment has no `fileUrl` or it is not valid, there are too many redirects, or
   * Todoist asks to log in, because it did not accept the API token. With `status` when the server rejects the
   * download: 403 when the file was deleted from Todoist.
   *
   * @example
   * const file = await todoist.helpers.downloadAttachment(attachment);
   * await writeFile('agenda.pdf', Buffer.from(await file.arrayBuffer())); // from 'node:fs/promises'
   */
  downloadAttachment: async (attachment: Pick<FileAttachment, 'fileUrl'>): Promise<DownloadedFile> => {
    if (!attachment?.fileUrl) {
      throw new TodoistError('attachment.fileUrl is required to downloadAttachment');
    }
    return http.downloadFile(attachment.fileUrl);
  },
});
