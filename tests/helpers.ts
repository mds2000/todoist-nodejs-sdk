// Shared fixtures and fetch helpers. Payloads follow the Todoist API v1 OpenAPI spec.

export const API = 'https://api.todoist.com/api/v1/';

type MockResponseInit = { status?: number; headers?: Record<string, string> };

export const okResponse = (body: unknown, { status = 200, headers = {} }: MockResponseInit = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(headers),
  json: async () => body,
});

export const noContentResponse = () => ({
  ok: true,
  status: 204,
  headers: new Headers(),
  json: async () => {
    throw new Error('no body');
  },
});

export const errorResponse = (status: number, body: unknown, headers: Record<string, string> = {}) => ({
  ok: false,
  status,
  headers: new Headers(headers),
  json: async () => body,
});

/** Returns the URL (as URL object) of the n-th fetch call. */
export const calledUrl = (mockFetch: jest.Mock, n = 0): URL => new URL(mockFetch.mock.calls[n][0]);

export const rawTask = (overrides: Record<string, unknown> = {}) => ({
  user_id: '2671355',
  id: '6X7rM8997g3RQmvh',
  project_id: '6Jf8VQXxpwv56VQ7',
  section_id: '3Ty8VQXxpwv28PK3',
  parent_id: null,
  added_by_uid: '2671355',
  assigned_by_uid: null,
  responsible_uid: null,
  labels: ['work', 'urgent'],
  deadline: { date: '2025-02-20', lang: 'en' },
  duration: { amount: 30, unit: 'minute' },
  is_collapsed: false,
  checked: false,
  is_deleted: false,
  added_at: '2025-01-10T08:00:00.000000Z',
  completed_at: null,
  completed_by_uid: null,
  updated_at: '2025-01-17T10:30:00Z',
  due: { date: '2025-02-12', is_recurring: false, lang: 'en', string: 'tomorrow' },
  priority: 4,
  child_order: 3,
  order_key: 'a0',
  content: 'Buy milk',
  description: 'Semi-skimmed',
  note_count: 0,
  day_order: -1,
  completed_count: 0,
  postponed_count: 2,
  attribution: {},
  ...overrides,
});

export const rawProject = (overrides: Record<string, unknown> = {}) => ({
  id: '6Jf8VQXxpwv56VQ7',
  can_assign_tasks: false,
  can_comment: true,
  order_key: 'a1',
  is_collapsed: false,
  color: 'charcoal',
  icon: null,
  creator_uid: '2671355',
  created_at: '2024-12-01T09:00:00Z',
  is_archived: false,
  is_deleted: false,
  is_favorite: true,
  is_frozen: false,
  name: 'Inbox',
  is_shared: false,
  updated_at: '2025-01-17T10:30:00Z',
  view_style: 'list',
  default_order_key: null,
  description: '',
  public_key: 'abc-123',
  access: null,
  role: null,
  parent_id: null,
  inbox_project: true,
  ...overrides,
});

export const rawWorkspaceProject = (overrides: Record<string, unknown> = {}) => {
  const { inbox_project: _inbox, ...base } = rawProject({ id: 'wsProject1', name: 'Team', inbox_project: false });
  return {
    ...base,
    collaborator_role_default: 'READ_WRITE',
    folder_id: null,
    is_invite_only: null,
    is_link_sharing_enabled: true,
    status: 'IN_PROGRESS',
    workspace_id: '123456',
    is_pending_default_collaborator_invites: false,
    is_project_insights_enabled: false,
    parent_id: null,
    ...overrides,
  };
};

export const rawSection = (overrides: Record<string, unknown> = {}) => ({
  id: '3Ty8VQXxpwv28PK3',
  user_id: '2671355',
  project_id: '6Jf8VQXxpwv56VQ7',
  added_at: '2025-01-10T08:00:00Z',
  updated_at: null,
  archived_at: null,
  name: 'Groceries',
  description: null,
  order_key: 'a0',
  is_collapsed: false,
  is_archived: false,
  is_deleted: false,
  ...overrides,
});

/** `GET sections/archived` response. The API omits `next_cursor` on the last page. */
export const rawArchivedSectionsPage = (sections: unknown[], next_cursor?: string) => ({
  sections,
  completed_info: [{ section_id: '3Ty8VQXxpwv28PK3', completed_items: 7 }],
  total: 3,
  has_more: next_cursor !== undefined,
  ...(next_cursor !== undefined ? { next_cursor } : {}),
});

export const rawLabel = (overrides: Record<string, unknown> = {}) => ({
  id: '2156154810',
  name: 'work',
  color: 'berry_red',
  order_key: 'a0',
  is_favorite: true,
  ...overrides,
});
