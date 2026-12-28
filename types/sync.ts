import type { Comment, FileAttachment } from './comments';
import type { TodoistError } from './common';
import type { Filter } from './filters';
import type { Label } from './labels';
import type { Project } from './projects';
import type { Reminder } from './reminders';
import type { Section } from './sections';
import type { Deadline, Duration, Task } from './tasks';
import type { User } from './user';

/** Kind of data that `sync.read` can return. */
export type SyncResourceType =
  'tasks' | 'projects' | 'sections' | 'labels' | 'comments' | 'reminders' | 'filters' | 'user';

export interface SyncReadRequest {
  /** What to return. At least one. */
  resourceTypes: readonly SyncResourceType[];
  /**
   * `syncToken` of the previous result, to get only what changed since then. Omit it to get all the active data (a full
   * sync). Use it with the same `resourceTypes`.
   */
  syncToken?: string;
}

/** Personal label, with whether it was deleted. */
export interface SyncLabel extends Label {
  isDeleted: boolean;
}

/** Comment, with the task or project it belongs to. */
export interface SyncComment extends Comment {
  /** `null` when it is a comment of a project. */
  taskId: string | null;
  /** `null` when it is a comment of a task. */
  projectId: string | null;
}

/**
 * Data returned by `sync.read`. A list is empty when nothing changed, and also when its type was not requested.
 *
 * After an incremental sync, `isDeleted` marks what to remove from your copy, by `id`: names and contents come back
 * empty. When a project is deleted, its tasks may not be returned, so remove what it contains too. Tasks that were
 * completed (`checked`) and projects and sections that were archived (`isArchived`) are also returned.
 */
export interface SyncReadResult {
  /** Store it, and pass it in the next call to get only what changed. */
  syncToken: string;
  /** `true` when the result is all the active data, which replaces your copy. `false` when it is only the changes. */
  fullSync: boolean;
  tasks: Task[];
  projects: Project[];
  sections: Section[];
  /** Personal labels. Shared ones are only in the `labels` of each task. */
  labels: SyncLabel[];
  comments: SyncComment[];
  /** Location reminders are not included. */
  reminders: Reminder[];
  filters: Filter[];
  /** `null` when the user did not change or was not requested. */
  user: User | null;
}

/** Due date in a command. Set `date` or `string`. */
export interface SyncDue {
  /** `YYYY-MM-DD`, or `YYYY-MM-DDTHH:MM:SS` with a time. With a final `Z`, it is in UTC. */
  date?: string;
  /** Date in natural language, e.g. `every monday at 9am`. */
  string?: string;
  /** Language of `string`, e.g. `en`. */
  lang?: string;
  /** Timezone name, such as `Europe/Madrid`, for a time in a fixed timezone. By default, for UTC times, the user's. */
  timezone?: string | null;
  isRecurring?: boolean;
}

interface SyncTaskFields {
  /** Can contain Markdown. */
  description?: string;
  /** `null` for no due date. */
  due?: SyncDue | null;
  /** `null` for no deadline. */
  deadline?: (Pick<Deadline, 'date'> & Partial<Deadline>) | null;
  /** From 1 (normal) to 4 (urgent), the reverse of the apps: `p1` is 4. */
  priority?: number;
  /** Label names, not IDs. In `item_update`, it replaces the whole list; `[]` removes every label. */
  labels?: string[];
  /** ID of the user the task is assigned to, in a shared project. `null` for nobody. */
  responsibleUid?: string | null;
  /** Position among the tasks with the same project, section and parent: tasks sort by comparing keys as text. */
  orderKey?: string;
  /** Position in the day views, such as Today. The lowest number goes first. */
  dayOrder?: number;
  isCollapsed?: boolean;
  /** `null` for no duration. */
  duration?: Duration | null;
}

interface SyncProjectFields {
  /** Color name, such as `berry_red`. */
  color?: string;
  /** Icon name, such as `lightbulb`. `null` for the default icon. */
  icon?: string | null;
  isFavorite?: boolean;
  /** How to show the tasks: `list`, `board`, `calendar` or `table`. */
  viewStyle?: string;
  /** Position among the projects with the same parent: projects sort by comparing keys as text. */
  orderKey?: string;
  /** 1024 characters at most. Todoist only uses it in team projects. */
  description?: string;
}

interface SyncListFields {
  /** Color name, such as `berry_red`. */
  color?: string;
  /** Position in the list: labels and filters sort by comparing keys as text. */
  orderKey?: string;
  isFavorite?: boolean;
}

interface SyncId {
  /** ID of the object, or the `tempId` of an earlier command. */
  id: string;
}

/**
 * Arguments of the most common commands, by command type. The names are those of the Todoist Sync guide: a task is an
 * `item` and a comment is a `note`.
 *
 * Every argument that takes an ID also takes the `tempId` of an earlier command in the same call.
 */
export interface SyncCommandArgs {
  /** Creates a task. In the Inbox, unless `projectId` is set. */
  item_add: SyncTaskFields & {
    /** Can contain Markdown. */
    content: string;
    projectId?: string;
    sectionId?: string | null;
    /** ID of the parent task, to create a subtask. */
    parentId?: string | null;
    /** Adds the default reminder of the user when the task has a due date with a time. */
    autoReminder?: boolean;
    /** Adds the labels written as `@name` in `content`, and creates those that do not exist. */
    autoParseLabels?: boolean;
  };
  /** Updates a task. Omitted fields keep their value. */
  item_update: SyncId & SyncTaskFields & { content?: string };
  /** Moves a task to the end of a project, a section or a parent task. Needs exactly one of them. */
  item_move: SyncId &
    (
      | { projectId: string; sectionId?: undefined; parentId?: undefined }
      | { sectionId: string; projectId?: undefined; parentId?: undefined }
      | { parentId: string; projectId?: undefined; sectionId?: undefined }
    );
  /** Completes a task as the apps do: a recurring one moves to its next occurrence. */
  item_close: SyncId;
  /** Completes a task and its subtasks, also when it is recurring. */
  item_complete: SyncId & {
    /** Date and time in UTC, e.g. `2025-01-15T10:30:00Z`. Now by default. */
    completedAt?: string;
  };
  /** Makes a completed task active again, and also its parent tasks and its section. */
  item_uncomplete: SyncId;
  /** Deletes a task and all of its subtasks. */
  item_delete: SyncId;
  project_add: SyncProjectFields & {
    name: string;
    /** ID of the parent project, to create a sub-project. */
    parentId?: string | null;
  };
  /** Updates a project. Omitted fields keep their value. */
  project_update: SyncId & SyncProjectFields & { name?: string; isCollapsed?: boolean };
  /** Deletes a project and everything in it, including its sub-projects. */
  project_delete: SyncId;
  section_add: {
    name: string;
    projectId: string;
    description?: string;
    /** Position in the project: sections sort by comparing keys as text. */
    orderKey?: string;
  };
  /** Updates a section. Omitted fields keep their value. */
  section_update: SyncId & {
    name?: string;
    /** `null` clears it. */
    description?: string | null;
    /** Position in the project: sections sort by comparing keys as text. */
    orderKey?: string;
    isCollapsed?: boolean;
  };
  /** Deletes a section and all of its tasks. */
  section_delete: SyncId;
  /** Creates a personal label. */
  label_add: SyncListFields & { name: string };
  /** Updates a personal label. Omitted fields keep their value. */
  label_update: SyncId & SyncListFields & { name?: string };
  /** Deletes a personal label. */
  label_delete: SyncId & {
    /** `all`, the default, also removes it from every task. `none` keeps it on the tasks, as a shared label. */
    cascade?: 'all' | 'none';
  };
  /** Adds a comment to a task (`itemId`) or a project (`projectId`). */
  note_add: ({ itemId: string; projectId?: undefined } | { projectId: string; itemId?: undefined }) & {
    /** Can contain Markdown. */
    content: string;
    /**
     * File to attach: the result of `uploads.uploadFile`. Unlike `comments.createComment`, it does not accept external
     * URLs.
     */
    fileAttachment?: FileAttachment;
    /** IDs of the users to notify. */
    uidsToNotify?: string[];
  };
  note_update: SyncId & {
    content: string;
    /** File to attach: the result of `uploads.uploadFile`. */
    fileAttachment?: FileAttachment;
  };
  note_delete: SyncId;
  filter_add: SyncListFields & {
    name: string;
    /** Todoist filter query, e.g. `today | overdue`. */
    query: string;
    /** Can contain Markdown. */
    description?: string;
  };
  /** Updates a filter. Omitted fields keep their value. */
  filter_update: SyncId & SyncListFields & { name?: string; query?: string; description?: string };
  filter_delete: SyncId;
}

/** Type of a command whose arguments are typed. */
export type SyncCommandType = keyof SyncCommandArgs;

interface SyncCommandBase<Type extends string, Args> {
  /** Command type, as in the Todoist Sync guide. */
  type: Type;
  args: Args;
  /**
   * Any text of your own that stands for the ID of the object to create, so that later commands in the same call can use
   * it. The real ID is in `tempIdMapping`: set `tempId` in the commands whose new ID you need.
   */
  tempId?: string;
  /**
   * Identifies the command. Todoist skips a command whose UUID already succeeded in the last 14 days, so set it yourself
   * and send the same one to retry safely. Generated when omitted.
   */
  uuid?: string;
}

/**
 * One change for `sync.write`. The commands in `SyncCommandArgs` have typed arguments. Any other command of the Todoist
 * Sync guide works too, with untyped ones: `SyncCommand<string>` in a variable.
 */
export type SyncCommand<Type extends string = SyncCommandType> = Type extends SyncCommandType
  ? SyncCommandBase<Type, SyncCommandArgs[Type]>
  : SyncCommandBase<Type, Record<string, unknown>>;

export interface SyncCommandResult {
  uuid: string;
  /** Command type, as it was sent. */
  type: string;
  ok: boolean;
  /** Why the command failed. Only set when `ok` is `false`. */
  error?: TodoistError;
}

export interface SyncWriteResult {
  /** `true` when every command succeeded. */
  ok: boolean;
  /** One entry per command, in the order they were sent. */
  results: SyncCommandResult[];
  /** Real IDs of the created objects, by `tempId`. Those created without a `tempId`, and commands that failed, are not included. */
  tempIdMapping: Record<string, string>;
}
