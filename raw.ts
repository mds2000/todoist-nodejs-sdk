import type { components, operations } from './generated/todoist-api';

type JsonContent<T> = T extends { content: { 'application/json': infer Body } } ? Body : never;

/** JSON body returned by an operation on `200`, by OpenAPI `operationId`. */
export type JsonResponse<Id extends keyof operations> = operations[Id]['responses'] extends { 200: infer Response }
  ? JsonContent<Response>
  : never;

/** JSON body accepted by an operation, by OpenAPI `operationId`. */
export type JsonBody<Id extends keyof operations> = operations[Id] extends { requestBody: infer Body }
  ? JsonContent<Body>
  : never;

/**
 * Use with `satisfies` on a request body: rejects keys the operation does not accept, such as camelCase ones.
 * Checks names only, because some public types are wider than the API ones.
 */
export type BodyKeys<Id extends keyof operations> = Partial<Record<keyof JsonBody<Id>, unknown>>;

/** Like `BodyKeys`, for the query parameters of an operation. */
export type QueryKeys<Id extends keyof operations> = Partial<
  Record<keyof NonNullable<operations[Id]['parameters']['query']>, unknown>
>;

type Schemas = components['schemas'];

export type RawUser = Schemas['UserSyncView'];
export type RawProductivityStats = Schemas['ProductivityStatsResponse'];
export type RawTask = Schemas['ItemSyncView'];
export type RawProject = Schemas['AnyProjectOrderKeyViewResponse'];
export type RawCollaborator = Schemas['Collaborator'];
export type RawSection = Schemas['SectionOrderKeyView'];
/** Archived sections use `sections` instead of `results`, and omit `next_cursor` on the last page. */
export type RawArchivedSectionsPage = Schemas['SectionsOrderKeyArchiveResponse'];
export type RawLabel = Schemas['LabelOrderKeyRestView'];
export type RawSharedLabel = Schemas['SharedLabelName'];
export type RawComment = Schemas['NoteSyncView'];

type RawThumbnail = [url: string, width: number, height: number];

/** The spec types comment attachments as a free-form object. These are the fields that the uploads endpoint and the guide document. */
export type RawFileAttachment = {
  [Key in keyof Omit<Schemas['UploadResult'], 'upload_state'>]?: Schemas['UploadResult'][Key] | null;
} & {
  upload_state?: string | null;
  tn_l?: RawThumbnail | null;
  tn_m?: RawThumbnail | null;
  tn_s?: RawThumbnail | null;
  file_duration?: number | null;
};

export type RawUpload = Schemas['UploadResult'];
export type RawUploadForm = Schemas['Body_upload_file_api_v1_uploads_post'];

export type RawReminder = Schemas['NotificationSyncView'];
export type RawReminderDueInput = Schemas['ReminderDueAttribute'];

export type RawActivityEvent = Schemas['ActivityEvents'];

export type RawWorkspace = Schemas['WorkspaceSyncView'];
/**
 * What `GET /workspaces` really returns. The spec says `WorkspaceSyncView`, but the API sends the IDs as numbers and
 * `date_created` instead of `created_at`, and leaves out the role, the counts, the invitations and the logos.
 */
export type RawWorkspaceSummary = Pick<
  RawWorkspace,
  | 'name'
  | 'description'
  | 'plan'
  | 'is_guest_allowed'
  | 'is_link_sharing_enabled'
  | 'is_trial_pending'
  | 'domain_name'
  | 'domain_discovery'
  | 'restrict_email_domains'
  | 'is_deleted'
> & { id: string | number; creator_id: string | number; created_at?: string | null; date_created?: string | null };
export type RawFolder = Schemas['FolderOrderKeyRestView'];

export type RawFilter = Schemas['FilterSyncView'];
export type RawSyncLabel = Schemas['LabelSyncView'];
/** Comments of tasks have `item_id`, and comments of projects have `project_id`. */
export type RawSyncComment = RawComment & { item_id?: string | null; project_id?: string | null };

/** `POST sync` is not in the OpenAPI spec. From the Sync guide: only what was requested, or changed, is present. */
export interface RawSyncResponse {
  sync_token: string;
  full_sync: boolean;
  items?: RawTask[];
  projects?: RawProject[];
  sections?: RawSection[];
  labels?: RawSyncLabel[];
  notes?: RawSyncComment[];
  project_notes?: RawSyncComment[];
  reminders?: RawReminder[];
  filters?: RawFilter[];
  user?: RawUser | null;
}

export interface RawSyncCommandError {
  error?: string;
  error_tag?: string;
  error_code?: number;
  http_code?: number;
  error_extra?: Record<string, unknown>;
}

export interface RawSyncWriteResponse {
  /** By command UUID. */
  sync_status?: Record<string, 'ok' | { operation: unknown; http_code?: undefined } | RawSyncCommandError>;
  temp_id_mapping?: Record<string, string>;
}

/** Standard cursor-paginated response. */
export interface RawPage<T> {
  results: T[];
  next_cursor: string | null;
}

/** Completed tasks use `items` instead of `results`. Both endpoints (by completion and by due date) share it. */
export type RawCompletedTasksPage =
  JsonResponse<'tasks_completed_by_completion_date_api_v1_tasks_completed_by_completion_date_get'>;
