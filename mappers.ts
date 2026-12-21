import type { Deadline, Due, Duration, Label, Paginated, Project, Section, Task } from './types';

/** Returns `value` if defined, otherwise `null`. Keeps explicit nulls from the API as `null`. */
const nullable = <T>(value: T | null | undefined): T | null => (value === undefined ? null : value);

const mapDue = (due: any): Due | null => {
  if (!due) return null;
  const mapped: Due = {
    date: due.date,
    string: due.string,
    lang: due.lang,
    isRecurring: Boolean(due.is_recurring),
  };
  if (due.timezone !== undefined) mapped.timezone = due.timezone;
  return mapped;
};

const mapDeadline = (deadline: any): Deadline | null =>
  deadline ? { date: deadline.date, lang: deadline.lang } : null;

const mapDuration = (duration: any): Duration | null =>
  duration ? { amount: Number(duration.amount), unit: duration.unit } : null;

export const mapTask = (t: any): Task => ({
  id: t.id,
  userId: t.user_id,
  projectId: t.project_id,
  sectionId: nullable(t.section_id),
  parentId: nullable(t.parent_id),
  addedByUid: nullable(t.added_by_uid),
  assignedByUid: nullable(t.assigned_by_uid),
  responsibleUid: nullable(t.responsible_uid),
  labels: t.labels ?? [],
  deadline: mapDeadline(t.deadline),
  duration: mapDuration(t.duration),
  isCollapsed: Boolean(t.is_collapsed),
  checked: Boolean(t.checked),
  isDeleted: Boolean(t.is_deleted),
  addedAt: nullable(t.added_at),
  completedAt: nullable(t.completed_at),
  completedByUid: nullable(t.completed_by_uid),
  updatedAt: nullable(t.updated_at),
  due: mapDue(t.due),
  priority: t.priority,
  childOrder: t.child_order,
  orderKey: nullable(t.order_key),
  content: t.content,
  description: t.description ?? '',
  noteCount: t.note_count ?? 0,
  dayOrder: t.day_order,
  completedCount: t.completed_count ?? 0,
  postponedCount: t.postponed_count ?? 0,
});

export const mapProject = (p: any): Project => {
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
    inboxProject: Boolean(p.inbox_project),
    creatorUid: nullable(p.creator_uid),
    role: nullable(p.role),
    parentId: nullable(p.parent_id),
    publicKey: p.public_key,
    createdAt: nullable(p.created_at),
    updatedAt: nullable(p.updated_at),
  };
  if (p.workspace_id !== undefined) {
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

export const mapSection = (s: any): Section => ({
  id: s.id,
  userId: s.user_id,
  projectId: s.project_id,
  addedAt: s.added_at,
  updatedAt: nullable(s.updated_at),
  archivedAt: nullable(s.archived_at),
  name: s.name,
  description: nullable(s.description),
  orderKey: nullable(s.order_key),
  isCollapsed: Boolean(s.is_collapsed),
  isArchived: Boolean(s.is_archived),
  isDeleted: Boolean(s.is_deleted),
});

export const mapLabel = (l: any): Label => ({
  id: l.id,
  name: l.name,
  color: l.color,
  orderKey: nullable(l.order_key),
  isFavorite: Boolean(l.is_favorite),
});

/** Maps a raw `{ results, next_cursor }` page using `mapItem`. */
export const mapPage = <T>(response: any, mapItem: (raw: any) => T): Paginated<T> => ({
  results: (response?.results ?? []).map(mapItem),
  nextCursor: nullable(response?.next_cursor),
});
