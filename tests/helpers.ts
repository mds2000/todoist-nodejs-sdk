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

export const rawUser = (overrides: Record<string, unknown> = {}) => ({
  id: '1234567',
  email: 'user@example.com',
  full_name: 'Example User',
  has_password: true,
  verification_status: 'verified',
  mfa_enabled: false,
  token: 'fake-token',
  is_premium: true,
  premium_status: 'current_personal_plan',
  premium_until: '2025-12-31T23:59:59Z',
  free_trial_expires_at: '2025-03-01T00:00:00Z',
  has_started_a_trial: true,
  joined_at: '2025-01-15T10:30:00Z',
  is_deleted: false,
  deleted_at: null,
  business_account_id: '7654321',
  date_format: 1,
  time_format: 1,
  sort_order: 0,
  theme_id: '6',
  theme_appearance: 'system',
  start_day: 1,
  weekend_start_day: 6,
  next_week: 2,
  auto_reminder: 30,
  urgent_reminder_device: null,
  status: null,
  start_page: 'inbox',
  inbox_project_id: '6XGgm6PHrGgMpCFX',
  lang: 'en',
  tz_info: { timezone: 'Europe/Madrid', gmt_string: '+02:00', hours: 2, minutes: 0, is_dst: 1 },
  karma: 1024,
  karma_trend: 'up',
  daily_goal: 5,
  weekly_goal: 25,
  days_off: [6, 7],
  is_celebrations_enabled: true,
  completed_count: 42,
  completed_today: 3,
  share_limit: 5,
  features: { webhooks: true },
  feature_identifier: '1234567',
  joinable_workspace: null,
  onboarding_completed: true,
  onboarding_initiated: true,
  onboarding_started: true,
  activated_user: true,
  has_magic_number: false,
  capture_sessions_usage: { current_count: 3, limit: 10, remaining: 7, reset_date: '2026-10-01T00:00:00+00:00' },
  image_id: 'abc123',
  avatar_big: 'https://example.com/avatar_big.jpg',
  avatar_medium: 'https://example.com/avatar_medium.jpg',
  avatar_s640: 'https://example.com/avatar_s640.jpg',
  avatar_small: 'https://example.com/avatar_small.jpg',
  websocket_url: 'wss://ws.example.com/ws?token=fake-token',
  ...overrides,
});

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

export const rawCollaborator = (overrides: Record<string, unknown> = {}) => ({
  id: 'user1',
  name: 'John Doe',
  email: 'john@example.com',
  ...overrides,
});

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

export const rawFilter = (overrides: Record<string, unknown> = {}) => ({
  id: '4638878',
  name: 'Important',
  query: 'priority 1',
  description: '',
  color: 'lime_green',
  item_order: 3,
  order_key: 'a0',
  is_deleted: false,
  is_favorite: false,
  is_frozen: false,
  ...overrides,
});

export const rawWorkspace = (overrides: Record<string, unknown> = {}) => ({
  id: '123456',
  name: 'Todoist',
  description: 'Team workspace',
  creator_id: '1234567',
  created_at: '2025-01-15T10:30:00Z',
  is_deleted: false,
  is_collapsed: false,
  role: 'ADMIN',
  plan: 'STARTER',
  pending_invitations: ['foo@example.com'],
  is_link_sharing_enabled: true,
  is_guest_allowed: true,
  is_trial_pending: false,
  invite_code: 'abc123',
  current_member_count: 5,
  current_active_projects: 10,
  domain_name: 'example.com',
  domain_discovery: false,
  restrict_email_domains: false,
  admin_sorting_applied: false,
  user_sorting_applied: false,
  project_sort_preference: 'MANUAL',
  properties: { country: 'ES' },
  logo_small: 'https://example.com/logo_small.jpg',
  logo_medium: 'https://example.com/logo_medium.jpg',
  logo_big: 'https://example.com/logo_big.jpg',
  logo_s640: 'https://example.com/logo_s640.jpg',
  ...overrides,
});

export const rawFolder = (overrides: Record<string, unknown> = {}) => ({
  id: '1234',
  name: 'Design',
  workspace_id: '123456',
  default_order_key: 'a1V',
  is_deleted: false,
  ...overrides,
});

export const rawComment = (overrides: Record<string, unknown> = {}) => ({
  id: '6XGgmFQrx44wfGHr',
  posted_uid: '1234567',
  content: 'Looks good to me.',
  file_attachment: null,
  uids_to_notify: ['1234567'],
  is_deleted: false,
  posted_at: '2025-01-15T10:30:00Z',
  reactions: { '👍': ['1234567'] },
  attribution: {},
  ...overrides,
});

export const rawReminder = (overrides: Record<string, unknown> = {}) => ({
  id: '6XGgmFQrx44wfGHr',
  item_id: '6XGgmFVcrG5RRjVr',
  notify_uid: '1234567',
  is_deleted: false,
  is_urgent: false,
  type: 'relative',
  minute_offset: 30,
  due: null,
  ...overrides,
});

export const rawUpload = (overrides: Record<string, unknown> = {}) => ({
  file_url: 'https://files.todoist.com/abc123/by/1234567/as/file.pdf',
  file_name: 'document.pdf',
  file_size: 12345,
  file_type: 'application/pdf',
  resource_type: 'file',
  image: null,
  image_width: null,
  image_height: null,
  upload_state: 'completed',
  ...overrides,
});

export const rawProductivityStats = (overrides: Record<string, unknown> = {}) => ({
  days_items: [{ date: '2025-02-12', items: [{ id: '6XGgm6PHrGgMpCFX', completed: 3 }], total_completed: 3 }],
  week_items: [
    { from: '2025-02-10', to: '2025-02-16', items: [{ id: '6XGgm6PHrGgMpCFX', completed: 12 }], total_completed: 12 },
  ],
  project_colors: { '6XGgm6PHrGgMpCFX': 'blue' },
  completed_count: 42,
  karma: 1024,
  karma_trend: 'up',
  karma_graph_data: [{ date: '2025-02-12', karma_avg: 1024 }],
  karma_last_update: 1,
  karma_update_reasons: [
    {
      time: '2025-02-12T10:30:00Z',
      new_karma: 1024,
      positive_karma: 1,
      negative_karma: 0,
      positive_karma_reasons: [2, 9],
      negative_karma_reasons: [50],
    },
  ],
  goals: {
    user: '1234567',
    user_id: '1234567',
    daily_goal: 5,
    weekly_goal: 25,
    ignore_days: [6, 7],
    vacation_mode: 0,
    karma_disabled: 0,
    current_daily_streak: { count: 5, start: '2025-02-10', end: '2025-02-14' },
    current_weekly_streak: { count: 2, start: '2025-02-03', end: '2025-02-16' },
    last_daily_streak: { count: 3, start: '2025-01-20', end: '2025-01-22' },
    last_weekly_streak: { count: 1, start: '2025-01-20', end: '2025-01-26' },
    max_daily_streak: { count: 10, start: '2025-01-01', end: '2025-01-10' },
    max_weekly_streak: { count: 4, start: '2025-01-01', end: '2025-01-28' },
  },
  ...overrides,
});

export const rawActivityEvent = (overrides: Record<string, unknown> = {}) => ({
  object_type: 'item',
  object_id: '6XGgmFVcrG5RRjVr',
  event_type: 'completed',
  event_date: '2025-02-12T12:00:00Z',
  id: 123456789,
  parent_project_id: '6XGgm6PHrGgMpCFX',
  parent_item_id: null,
  initiator_id: null,
  extra_data_id: 123456789,
  extra_data: { content: 'Buy milk' },
  ...overrides,
});
