import type { ListRequest, PaginationRequest } from './common';

/** Kind of object an event is about. The API calls tasks `item` and comments `note`; the SDK translates both ways. */
export type ActivityObjectType = 'project' | 'section' | 'task' | 'comment';

type KnownActivityEventType =
  | 'added'
  | 'deleted'
  | 'updated'
  | 'archived'
  | 'unarchived'
  | 'completed'
  | 'uncompleted'
  | 'shared'
  | 'left'
  | 'moved';

/**
 * What happened to the object. `shared` and `left` are about projects, `completed` and `uncompleted` about tasks, and
 * `moved` is a task that changed project or section. Any other string is accepted, because the API can add event types.
 */
export type ActivityEventType = KnownActivityEventType | (string & {});

/**
 * Details of an event. Which fields are present depends on the event, and a `last*` field holds the value before the
 * change. Fields that the API does not document are kept too, with their name in camelCase and their value untouched,
 * except for numeric IDs, which become strings.
 */
export interface ActivityExtraData {
  /** Name of the project. */
  name?: string;
  lastName?: string;
  /** Content of the task or comment. */
  content?: string;
  lastContent?: string;
  description?: string | null;
  lastDescription?: string | null;
  dueDate?: string | null;
  lastDueDate?: string | null;
  /** The API does not document the format of this value. */
  deadline?: unknown;
  /** The API does not document the format of this value. */
  lastDeadline?: unknown;
  /** Amount of `durationUnit`. */
  duration?: number | null;
  lastDuration?: number | null;
  durationUnit?: string | null;
  lastDurationUnit?: string | null;
  /** 1 = normal … 4 = urgent. */
  priority?: number;
  lastPriority?: number;
  /** ID of the user the task is assigned to. */
  responsibleUid?: string | null;
  lastResponsibleUid?: string | null;
  /** Project the task was moved from. */
  sourceProjectId?: string | null;
  /** Project the task was moved to. */
  destinationProjectId?: string | null;
  /** Section of the task, when it is completed or moved to another section. */
  sectionId?: string | null;
  /** Section the task was in before it was moved. */
  lastSectionId?: string | null;
  /** Client that caused the event. */
  client?: string | null;
  [field: string]: unknown;
}

export interface ActivityEvent {
  /** ID of the log entry, not of the object. */
  id: string | null;
  objectType: ActivityObjectType;
  /** ID of the project, section, task or comment. */
  objectId: string;
  eventType: ActivityEventType;
  /** When it happened, e.g. `2025-02-12T12:00:00Z`. */
  eventDate: string;
  /** Project that contains the object. For project events, the project itself. */
  parentProjectId: string | null;
  /** For comment events, the task that has the comment. `null` for project and task events. */
  parentTaskId: string | null;
  /** User responsible for the event. `null` for objects that are not shared. */
  initiatorId: string | null;
  extraData: ActivityExtraData | null;
}

/** Combination of object and event type. Set at least one: an omitted field matches every type. */
export interface ActivityObjectEventType {
  objectType?: ActivityObjectType;
  eventType?: ActivityEventType;
}

/** Only an omitted or `undefined` filter means "no filter". An empty one (`''`, `[]` or `null`) throws. */
export interface GetActivitiesRequest extends ListRequest {
  /** Only return events of this type of object. With `!` in front (`'!task'`), every type except this one. */
  objectType?: ActivityObjectType | `!${ActivityObjectType}`;
  /** Only return events of this object. Needs its type: `objectType`, or a single object type in `objectEventTypes`. */
  objectId?: string;
  /** Only return events of this type. With `!` in front (`'!deleted'`), every type except this one. */
  eventType?: ActivityEventType | `!${KnownActivityEventType}`;
  /**
   * Only return events that match one of these combinations, e.g. `[{ objectType: 'task', eventType: 'deleted' }]`.
   * Todoist recommends it over `objectType` and `eventType`.
   */
  objectEventTypes?: ActivityObjectEventType[];
  /**
   * Only return events of this project, or of these ones, including their tasks and comments. With `!` in front of
   * every ID, exclude those projects instead.
   */
  parentProjectId?: string | string[];
  /** Only return events of this task and its comments. */
  parentTaskId?: string;
  /** With `objectId`, also return the events of its parent, such as the project of a task. */
  includeParentObject?: boolean;
  /** With `objectId`, also return the events of its children, such as the tasks and comments of a project. */
  includeChildObjects?: boolean;
  /**
   * Only return events caused by this user, or by these ones. With `!` in front of every ID, exclude those users
   * instead. For events without an initiator use `hasInitiator: false`, not `null`.
   */
  initiatorId?: string | string[];
  /** `false`: only events with no initiator, which are your own. `true`: only events caused by collaborators. */
  hasInitiator?: boolean;
  /**
   * Only return events of this workspace, or of these ones. Here `null` is a value: it means personal projects, which
   * are in no workspace. `[null, '123']` returns both.
   */
  workspaceId?: string | null | (string | null)[];
  /** Add information about comments to `extraData`, such as their content. */
  annotateComments?: boolean;
  /** Add information about parent objects to `extraData`, such as the name of the project or task. */
  annotateParents?: boolean;
  /** Only return events on or after this date, in ISO 8601 format, e.g. `2026-01-01T00:00:00Z`. */
  dateFrom?: string;
  /** Only return events before this date (exclusive), in ISO 8601 format, e.g. `2026-02-01T00:00:00Z`. */
  dateTo?: string;
}

export interface GetActivitiesPageRequest extends Omit<GetActivitiesRequest, 'limit'>, PaginationRequest {}
