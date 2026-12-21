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

type Schemas = components['schemas'];

export type RawTask = Schemas['ItemSyncView'];
export type RawProject = Schemas['AnyProjectOrderKeyViewResponse'];
export type RawSection = Schemas['SectionOrderKeyView'];
export type RawLabel = Schemas['LabelOrderKeyRestView'];

/** Standard cursor-paginated response. */
export interface RawPage<T> {
  results: T[];
  next_cursor: string | null;
}
