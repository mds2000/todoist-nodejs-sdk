import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapLabel } from '../mappers/labels';
import { collectAllPages } from '../pagination';
import type { BodyKeys, QueryKeys, RawLabel, RawPage, RawSharedLabel } from '../raw';
import {
  TodoistError,
  type CreateLabelRequest,
  type GetLabelsPageRequest,
  type GetLabelsRequest,
  type GetSharedLabelsPageRequest,
  type GetSharedLabelsRequest,
  type Label,
  type Paginated,
  type RenameSharedLabelRequest,
  type SearchLabelsPageRequest,
  type SearchLabelsRequest,
  type UpdateLabelRequest,
} from '../types';
import { validateQuery } from '../validation';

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
     * Throws `TodoistError` without calling the API when `query` is missing, empty or too long or `limit` is not a
     * positive integer, and with `status` when the API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * const labels = await todoist.labels.searchLabels({ query: 'priority-*', limit: 10 });
     */
    searchLabels: async (request: SearchLabelsRequest): Promise<Label[]> => {
      validateQuery(request, 'searchLabels');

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
      validateQuery(request, 'searchLabelsPage');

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
    /**
     * Returns the names of the labels on active tasks (all pages), or at most `limit` names. They are plain strings, not
     * `Label` objects: shared labels have no ID or color. Names of your personal labels are included unless
     * `omitPersonal` is `true`.
     *
     * Throws `TodoistError` without calling the API when `limit` is not a positive integer, and with `status` when the
     * API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * const names = await todoist.labels.getSharedLabels({ omitPersonal: true, limit: 10 });
     */
    getSharedLabels: async (request: GetSharedLabelsRequest = {}): Promise<string[]> => {
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => labels.getSharedLabelsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the names that `getSharedLabels` returns. To get the next page, pass `nextCursor` back as
     * `cursor` with the same filters; it is `null` on the last page.
     *
     * Throws `TodoistError` in the same cases as `getSharedLabels`, except that the API checks `limit` (200 at most).
     *
     * @example
     * const { results, nextCursor } = await todoist.labels.getSharedLabelsPage({ omitPersonal: true, limit: 10 });
     */
    getSharedLabelsPage: async (request: GetSharedLabelsPageRequest = {}): Promise<Paginated<string>> => {
      const response = await http.callTodoistApi<RawPage<RawSharedLabel>>({
        resource: `${resources.labels}/shared`,
        method: Method.Get,
        query: {
          omit_personal: request.omitPersonal,
          cursor: request.cursor,
          limit: request.limit,
        } satisfies QueryKeys<'shared_labels_api_v1_labels_shared_get'>,
      });
      return mapPage(response, (name) => name);
    },
    /**
     * Renames a shared label on **every active task that has it**, for example in shared projects. A task that already
     * has `newName` keeps it once. To rename a personal label, use `updateLabel`: with the name of a personal label, this
     * method changes the tasks but not the label itself.
     *
     * A name that no task has is not an error: nothing changes.
     *
     * Throws `TodoistError` without calling the API when `name` or `newName` is missing or empty, and with `status` when
     * the API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * await todoist.labels.renameSharedLabel({ name: 'waiting', newName: 'follow-up' });
     */
    renameSharedLabel: async (request: RenameSharedLabelRequest): Promise<void> => {
      if (!request?.name) {
        throw new TodoistError('name is required to renameSharedLabel');
      }
      if (!request.newName) {
        throw new TodoistError('newName is required to renameSharedLabel');
      }

      await http.callTodoistApi({
        resource: `${resources.labels}/shared/rename`,
        method: Method.Post,
        body: {
          name: request.name,
          new_name: request.newName,
        } satisfies BodyKeys<'shared_labels_rename_api_v1_labels_shared_rename_post'>,
      });
    },
    /**
     * Removes a shared label, by name, from **every active task that has it**, for example in shared projects. The tasks
     * are kept. To delete a personal label, use `deleteLabel`: with the name of a personal label, this method takes it
     * off the tasks but does not delete it.
     *
     * A name that no task has is not an error: nothing changes.
     *
     * Throws `TodoistError` without calling the API when `name` is missing or empty, and with `status` when the API
     * rejects the request, such as 401 for an invalid token.
     */
    removeSharedLabel: async (name: string): Promise<void> => {
      if (!name) {
        throw new TodoistError('name is required to removeSharedLabel');
      }

      await http.callTodoistApi({
        resource: `${resources.labels}/shared/remove`,
        method: Method.Post,
        body: { name } satisfies BodyKeys<'shared_labels_remove_api_v1_labels_shared_remove_post'>,
      });
    },
  };
  return labels;
};
