import type { CommentParent, CreateCommentRequest, FileAttachment } from './comments';
import type { TodoistError } from './common';
import type { Project } from './projects';
import type { Section } from './sections';
import type { SyncComment } from './sync';
import type { CreateTaskRequest, Task } from './tasks';
import type { BlobLike, UploadFileRequest } from './uploads';

/** Needs exactly one of `taskId` and `projectId`. */
export type AttachFileRequest = CommentParent &
  Pick<UploadFileRequest, 'file' | 'fileName' | 'fileType'> &
  Pick<CreateCommentRequest, 'uidsToNotify'> & {
    /** Text of the comment, 15,000 characters at most. Can contain Markdown. By default, `fileName`. */
    content?: string;
  };

/**
 * Task to create, with its subtasks. The fields are those of `tasks.createTask`. Set only one of `dueString`, `dueDate`
 * and `dueDatetime`, and `durationUnit` together with `duration`.
 */
export interface TaskTreeNode extends Omit<CreateTaskRequest, 'projectId' | 'sectionId' | 'parentId' | 'order'> {
  /** In the order in which they should appear. Todoist limits how many levels a task can have. */
  subtasks?: TaskTreeNode[];
}

export interface CreateTaskTreeRequest {
  /** The Inbox by default. */
  projectId?: string;
  sectionId?: string;
  /** ID of an existing task, to create the tasks as its subtasks. */
  parentId?: string;
  /** In the order in which they should appear. */
  tasks: TaskTreeNode[];
}

export interface CreatedTaskNode {
  /** ID of the new task, or `null` if it was not created. */
  id: string | null;
  content: string;
  /** Why the task was not created. */
  error?: TodoistError;
  subtasks: CreatedTaskNode[];
}

export interface CreateTaskTreeResult {
  /** `true` when every task was created. */
  ok: boolean;
  /** The same tree as in the request, in the same order. */
  tasks: CreatedTaskNode[];
}

export interface ExportProjectRequest {
  projectId: string;
  /** `false` by default. Reads the comments of the whole account: see `helpers.exportProject`. */
  includeComments?: boolean;
}

export interface ExportedTask extends Task {
  subtasks: ExportedTask[];
  /** Oldest first. Only with `includeComments`. */
  comments?: SyncComment[];
}

export interface ExportedSection extends Section {
  /** Tasks at the top level of the section. The others are in `subtasks`. */
  tasks: ExportedTask[];
}

export interface ExportedProject {
  project: Project;
  sections: ExportedSection[];
  /** Tasks without a section, at the top level. The others are in `subtasks`. */
  tasks: ExportedTask[];
  /** Comments of the project itself, oldest first. Only with `includeComments`. */
  comments?: SyncComment[];
}

/** Needs exactly one of `taskId`, `sectionId` and `projectId`. */
export type GetAttachmentsRequest =
  | { taskId: string; sectionId?: undefined; projectId?: undefined }
  | { sectionId: string; taskId?: undefined; projectId?: undefined }
  | { projectId: string; taskId?: undefined; sectionId?: undefined };

/** File of a comment, with the comment and the task or project it belongs to. */
export interface CommentAttachment {
  /** Pass it to `helpers.downloadAttachment` to get the contents of the file. */
  attachment: FileAttachment & { fileUrl: string };
  commentId: string;
  /** `null` when the comment is on the project itself. */
  taskId: string | null;
  /** `null` when the comment is on a task. */
  projectId: string | null;
  /** When the comment was posted, in ISO 8601 format, or `null` if unknown. */
  postedAt: string | null;
}

/** A standard `Blob`. In projects without the types of the DOM or Node.js, only its basic fields. */
export type DownloadedFile = typeof globalThis extends { Blob: { prototype: infer T } } ? T : BlobLike;
