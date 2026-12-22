import type { ListRequest, PaginationRequest } from './common';

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  viewStyle: string;
  icon: string | null;
  orderKey: string | null;
  defaultOrderKey: string | null;
  isCollapsed: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  isFavorite: boolean;
  isFrozen: boolean;
  isShared: boolean;
  canAssignTasks: boolean;
  canComment: boolean;
  /** Always `false` for workspace projects. */
  inboxProject: boolean;
  creatorUid: string | null;
  role: string | null;
  parentId: string | null;
  publicKey: string;
  createdAt: string | null;
  updatedAt: string | null;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `orderKey`. */
  childOrder?: number;
  /** @deprecated Not returned by API v1 (always `undefined`). Use `defaultOrderKey`. */
  defaultOrder?: number;
  // Workspace-only fields (absent on personal projects)
  workspaceId?: string;
  folderId?: string | null;
  collaboratorRoleDefault?: string;
  isInviteOnly?: boolean | null;
  isLinkSharingEnabled?: boolean;
  status?: 'PLANNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELED';
  isPendingDefaultCollaboratorInvites?: boolean;
  isProjectInsightsEnabled?: boolean;
}

export interface ProjectColaborator {
  id: string;
  name: string;
  email: string;
}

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

export interface CollaboratorAction {
  /** Names of the actions the role allows, such as `UPDATE_ITEM`. */
  actions: string[];
  name: CollaboratorRoleName;
}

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
  parentId?: string | number;
  color?: string | number;
  isFavorite?: boolean;
  viewStyle?: string;
}

export interface UpdateProjectRequest {
  projectId: string;
  name?: string;
  description?: string;
  color?: string | number;
  isFavorite?: boolean;
  viewStyle?: string;
  isCollapsed?: boolean;
}
