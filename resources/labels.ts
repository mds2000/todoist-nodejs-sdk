import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapLabel } from '../mappers/labels';
import { collectAllPages } from '../pagination';
import type { BodyKeys, RawPage, RawLabel } from '../raw';
import {
  TodoistError,
  type CreateLabelRequest,
  type GetLabelsPageRequest,
  type GetLabelsRequest,
  type Label,
  type Paginated,
  type SearchLabelsPageRequest,
  type SearchLabelsRequest,
  type UpdateLabelRequest,
} from '../types';

export const createLabelsResource = (http: HttpClient) => {
  const labels = {
    /** Returns every personal label (all pages), or at most `limit` labels. */
    getLabels: async (request: GetLabelsRequest = {}): Promise<Label[]> =>
      collectAllPages((cursor, limit) => labels.getLabelsPage({ cursor, limit }), request.limit),
    /** Returns one page of personal labels. */
    getLabelsPage: async (request: GetLabelsPageRequest = {}): Promise<Paginated<Label>> => {
      const response = await http.callTodoistApi<RawPage<RawLabel>>({
        resource: resources.labels,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapLabel);
    },
    /**
     * Searches personal labels by name and returns every match (all pages), or at most `limit` labels, sorted by
     * `orderKey`. Case-insensitive; `*` in `query` is a wildcard.
     *
     * Throws `TodoistError` without calling the API when `query` is missing or empty or `limit` is not a positive
     * integer, and with `status` when the API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * const labels = await todoist.labels.searchLabels({ query: 'priority-*', limit: 10 });
     */
    searchLabels: async (request: SearchLabelsRequest): Promise<Label[]> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchLabels');
      }

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => labels.searchLabelsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the personal labels whose name matches `query`, sorted by `orderKey`. To get the next page,
     * pass `nextCursor` back as `cursor` with the same filters; it is `null` on the last page.
     *
     * Throws `TodoistError` in the same cases as `searchLabels`, except that the API checks `limit` (200 at most).
     *
     * @example
     * const { results, nextCursor } = await todoist.labels.searchLabelsPage({ query: 'priority-*', limit: 10 });
     */
    searchLabelsPage: async (request: SearchLabelsPageRequest): Promise<Paginated<Label>> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchLabelsPage');
      }

      const response = await http.callTodoistApi<RawPage<RawLabel>>({
        resource: `${resources.labels}/search`,
        method: Method.Get,
        query: { query: request.query, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapLabel);
    },
    /** Returns one personal label. Throws `TodoistError` with `status` 404 when it does not exist. */
    getLabelById: async (labelId: string): Promise<Label> => {
      if (!labelId) {
        throw new TodoistError('labelId is required to getLabelById');
      }

      const response = await http.callTodoistApi<RawLabel>({
        resource: `${resources.labels}/${pathId(labelId)}`,
        method: Method.Get,
      });
      return mapLabel(response);
    },
    /** Creates a personal label and returns it. The API rejects it when the plan's label limit is reached. */
    createLabel: async (request: CreateLabelRequest): Promise<Label> => {
      if (!request.name) {
        throw new TodoistError('name is required to createLabel');
      }

      const response = await http.callTodoistApi<RawLabel>({
        resource: resources.labels,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          name: request.name,
          color: request.color,
          is_favorite: request.isFavorite,
          order_key: request.orderKey,
        } satisfies BodyKeys<'create_label_api_v1_labels_post'>,
      });
      return mapLabel(response);
    },
    /** Updates a personal label and returns it. Omitted fields keep their value; at least one is required. */
    updateLabel: async (request: UpdateLabelRequest): Promise<Label> => {
      if (!request.labelId) {
        throw new TodoistError('labelId is required to updateLabel');
      }

      // `undefined` fields are omitted when the body is serialized.
      const body = {
        name: request.name,
        color: request.color,
        is_favorite: request.isFavorite,
        order_key: request.orderKey,
      } satisfies BodyKeys<'update_label_api_v1_labels__label_id__post'>;
      if (Object.values(body).every((value) => value === undefined)) {
        throw new TodoistError('name, color, isFavorite or orderKey is required to updateLabel');
      }

      const response = await http.callTodoistApi<RawLabel>({
        resource: `${resources.labels}/${pathId(request.labelId)}`,
        method: Method.Post,
        body,
      });
      return mapLabel(response);
    },
    /** Deletes a personal label and removes it from every task. */
    deleteLabel: async (labelId: string): Promise<void> => {
      if (!labelId) {
        throw new TodoistError('labelId is required to deleteLabel');
      }

      await http.callTodoistApi({
        resource: `${resources.labels}/${pathId(labelId)}`,
        method: Method.Delete,
      });
    },
  };
  return labels;
};
