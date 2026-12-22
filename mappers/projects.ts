import type { Project, ProjectColaborator } from '../types';
import type { RawCollaborator, RawProject } from '../raw';
import { nullable } from './common';

export const mapProject = (p: RawProject): Project => {
  const project: Project = {
    id: p.id,
    name: p.name,
    description: p.description ?? '',
    color: p.color,
    viewStyle: p.view_style,
    icon: nullable(p.icon),
    orderKey: nullable(p.order_key),
    defaultOrderKey: nullable(p.default_order_key),
    isCollapsed: Boolean(p.is_collapsed),
    isArchived: Boolean(p.is_archived),
    isDeleted: Boolean(p.is_deleted),
    isFavorite: Boolean(p.is_favorite),
    isFrozen: Boolean(p.is_frozen),
    isShared: Boolean(p.is_shared),
    canAssignTasks: Boolean(p.can_assign_tasks),
    canComment: Boolean(p.can_comment),
    inboxProject: 'inbox_project' in p && Boolean(p.inbox_project),
    creatorUid: nullable(p.creator_uid),
    role: nullable(p.role),
    parentId: nullable(p.parent_id),
    publicKey: p.public_key,
    createdAt: nullable(p.created_at),
    updatedAt: nullable(p.updated_at),
  };
  if ('workspace_id' in p) {
    project.workspaceId = p.workspace_id;
    project.folderId = nullable(p.folder_id);
    project.collaboratorRoleDefault = p.collaborator_role_default;
    project.isInviteOnly = nullable(p.is_invite_only);
    project.isLinkSharingEnabled = p.is_link_sharing_enabled;
    project.status = p.status;
    project.isPendingDefaultCollaboratorInvites = p.is_pending_default_collaborator_invites;
    project.isProjectInsightsEnabled = p.is_project_insights_enabled;
  }
  return project;
};

export const mapCollaborator = (c: RawCollaborator): ProjectColaborator => ({
  id: c.id,
  name: c.name,
  email: c.email,
});
