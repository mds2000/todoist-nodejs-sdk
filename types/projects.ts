import type { ListRequest, PaginationRequest } from './common';

/** Personal or workspace project. Only workspace projects have `workspaceId` and the fields after it. */
export interface Project {
  id: string;
  name: string;
  description: string;
  /** Color name, such as `berry_red`. Todoist can add more: show an unknown one as `charcoal`. */
  color: string;
  /** How the tasks are shown: `list`, `board`, `calendar` or `table`. */
  viewStyle: string;
  /** Icon name, such as `lightbulb`, or `null` for the default icon. Todoist can add more. */
  icon: string | null;
  /**
   * Position among the projects with the same parent: projects sort by comparing keys as text. Always `null` for
   * workspace projects, and `null` for personal ones until Todoist assigns it.
   */
  orderKey: string | null;
  /**
   * Position in the shared order of the workspace, among its folders and projects. `null` for personal projects, and
   * for workspace ones until Todoist assigns it.
   */
  defaultOrderKey: string | null;
  /** Whether the project is collapsed in your view. */
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  isFavorite: boolean;
  /** Whether the project cannot be modified, because it comes from a canceled subscription. */
  isFrozen: boolean;
  isShared: boolean;
  /** Whether you can assign tasks in the project. */
  canAssignTasks: boolean;
  /** Whether you can comment in the project. */
  canComment: boolean;
  /** Whether it is your Inbox. Always `false` for workspace projects. */
  inboxProject: boolean;
  /** ID of the user who created the project. */
  creatorUid: string | null;
  /** Your role in the project, such as `CREATOR`, `ADMIN`, `READ_WRITE`, `EDIT_ONLY` or `COMPLETE_ONLY`. */
  role: string | null;
  /** ID of the parent project, or `null` for a root project. */
  parentId: string | null;
  /** Key for public access, or an empty string when public access is disabled. */
  publicKey: string;
  /** Date and time in ISO 8601 format, e.g. `2025-01-15T10:30:00Z`, or `null` if unknown. */
  createdAt: string | null;
  /** Date and time in ISO 8601 format, or `null` if unknown. */
  updatedAt: string | null;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  childOrder?: number;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `defaultOrderKey`. */
  defaultOrder?: number;
  // Workspace-only fields (absent on personal projects)
  workspaceId?: string;
  /** ID of the workspace folder that contains the project, or `null` when it is in none. */
  folderId?: string | null;
  /** Role that new collaborators get, such as `READ_WRITE`. */
  collaboratorRoleDefault?: string;
  /** Whether an invitation is needed to join the project. */
  isInviteOnly?: boolean | null;
  /** Whether invitation links are enabled. */
  isLinkSharingEnabled?: boolean;
  status?: 'PLANNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELED';
  /** Whether Todoist is still creating the invitations of the default collaborators. */
  isPendingDefaultCollaboratorInvites?: boolean;
  isProjectInsightsEnabled?: boolean;
}

export interface ProjectColaborator {
  /** User ID, for example for the `assigneeId` of a task. */
  id: string;
  /** Full name. */
  name: string;
  email: string;
}

/** Some role names. The API has more: see `CollaboratorRoleName`. */
export enum ProjectCollaboratorActionName {
  CREATOR = 'CREATOR',
  ADMIN = 'ADMIN',
  READ_WRITE = 'READ_WRITE',
  READ_ONLY = 'READ_ONLY',
}

/**
 * Role name returned by `getProjectPermissions`: a known project or workspace role, or any other string,
 * because the API can add roles.
 */
export type CollaboratorRoleName =
  | ProjectCollaboratorActionName
  | 'CREATOR'
  | 'ADMIN'
  | 'READ_WRITE'
  | 'EDIT_ONLY'
  | 'COMPLETE_ONLY'
  | 'MEMBER'
  | 'GUEST'
  // `string & {}` accepts any string and keeps editor autocompletion for the names above.
  | (string & {});

/** @deprecated Not used by the SDK: `CollaboratorAction.actions` is an array of action names. */
export interface Action {
  name: string;
}

/** A role and what it allows. */
export interface CollaboratorAction {
  /** Names of the actions the role allows, such as `UPDATE_ITEM`. */
  actions: string[];
  name: CollaboratorRoleName;
}

/** Roles and the actions that each one allows, in a project and in a workspace. */
export interface ProjectPermissions {
  projectCollaboratorActions: CollaboratorAction[];
  workspaceCollaboratorActions: CollaboratorAction[];
}

export interface GetProjectsRequest extends ListRequest {}

export interface GetProjectsPageRequest extends PaginationRequest {}

export interface GetArchivedProjectsRequest extends ListRequest {}

export interface GetArchivedProjectsPageRequest extends PaginationRequest {}

export interface SearchProjectsRequest extends ListRequest {
  /**
   * Text to match against the whole project name, from 1 to 1024 characters. Case-insensitive. `*` is a wildcard:
   * `Client *`, or `*text*` for names that contain the text. Write `\*` for a literal asterisk and `\\` for a literal
   * backslash; in a JavaScript string, escape each backslash too: `'Draft\\*'`.
   */
  query: string;
}

export interface SearchProjectsPageRequest extends Omit<SearchProjectsRequest, 'limit'>, PaginationRequest {}

export interface GetProjectColaboratorsRequest extends ListRequest {
  projectId: string;
  publicKey?: string;
}

export interface GetProjectColaboratorsPageRequest
  extends Omit<GetProjectColaboratorsRequest, 'limit'>, PaginationRequest {}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  /** ID of the parent project, to create a sub-project. The API ignores it when `workspaceId` is given. */
  parentId?: string | number;
  /** ID of the workspace to create the project in. Omit it to create a personal project. */
  workspaceId?: string;
  /** Color name, such as `berry_red`, or its numeric ID. `charcoal` by default. */
  color?: string | number;
  /** `false` by default. */
  isFavorite?: boolean;
  /** How to show the tasks: `list`, `board`, `calendar` or `table`. */
  viewStyle?: string;
}

/** Omitted fields keep their value. */
export interface UpdateProjectRequest {
  projectId: string;
  name?: string;
  description?: string;
  /** Color name, such as `berry_red`, or its numeric ID. */
  color?: string | number;
  isFavorite?: boolean;
  /** How to show the tasks: `list`, `board`, `calendar` or `table`. */
  viewStyle?: string;
  /** Whether the project is collapsed in your view. */
  isCollapsed?: boolean;
  /** ID of the folder to move the project into, or `null` to take it out of its folder. Only for workspace projects. */
  folderId?: string | null;
}
