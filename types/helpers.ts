import type { CommentParent, CreateCommentRequest } from './comments';
import type { TodoistError } from './common';
import type { Project } from './projects';
import type { Section } from './sections';
import type { SyncComment } from './sync';
import type { CreateTaskRequest, Task } from './tasks';
import type { UploadFileRequest } from './uploads';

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
