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

type Schemas = components['schemas'];

export type RawUser = Schemas['UserSyncView'];
export type RawTask = Schemas['ItemSyncView'];
export type RawProject = Schemas['AnyProjectOrderKeyViewResponse'];
export type RawSection = Schemas['SectionOrderKeyView'];
/** Archived sections use `sections` instead of `results`, and omit `next_cursor` on the last page. */
export type RawArchivedSectionsPage = Schemas['SectionsOrderKeyArchiveResponse'];
export type RawLabel = Schemas['LabelOrderKeyRestView'];

/** Standard cursor-paginated response. */
export interface RawPage<T> {
  results: T[];
  next_cursor: string | null;
}

/** Completed tasks use `items` instead of `results`. Both endpoints (by completion and by due date) share it. */
export type RawCompletedTasksPage =
  JsonResponse<'tasks_completed_by_completion_date_api_v1_tasks_completed_by_completion_date_get'>;
