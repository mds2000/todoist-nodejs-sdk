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
    /**
     * Returns every personal label (all pages), or at most `limit` labels, sorted by `orderKey`. Use `getLabelsPage` to
     * fetch them page by page, and `getSharedLabels` for the labels that only exist on tasks.
     *
     * @throws {TodoistError} When `limit` is not a positive integer.
     */
    getLabels: async (request: GetLabelsRequest = {}): Promise<Label[]> =>
      collectAllPages((cursor, limit) => labels.getLabelsPage({ cursor, limit }), request.limit),
    /**
     * Returns one page of personal labels, sorted by `orderKey`. For the next page, pass `nextCursor` back as `cursor`,
     * until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} With `status` 400 when `cursor` or `limit` is not valid.
     */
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
     * `orderKey`. Case-insensitive. `query` must match the whole name, unless it has the `*` wildcard. Use
     * `searchLabelsPage` to fetch the matches page by page.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, or `limit` is not a positive
     * integer.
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
     * Returns one page of the personal labels whose name matches `query`, sorted by `orderKey`. For the next page, pass
     * `nextCursor` back as `cursor` with the same `query`, until it is `null`. `limit` is the page size: 50 by default,
     * 200 at most.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters. With `status` 400 when `cursor` or
     * `limit` is not valid.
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
    /**
     * Returns one personal label. Shared labels have no ID.
     *
     * @throws {TodoistError} When `labelId` is missing. With `status` 404 when the label does not exist.
     */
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
    /**
     * Creates a personal label and returns it.
     *
     * @throws {TodoistError} When `name` is missing. With `status` when Todoist rejects the label: for example, when
     * the limit of labels of the user's plan is reached.
     *
     * @example
     * const label = await todoist.labels.createLabel({ name: 'waiting', color: 'berry_red', isFavorite: true });
     */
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
    /**
     * Updates a personal label and returns it. Omitted fields keep their value; at least one is required.
     *
     * @throws {TodoistError} When `labelId` is missing or there is no field to update. With `status` 404 when the label
     * does not exist.
     *
     * @example
     * const label = await todoist.labels.updateLabel({ labelId: 'label-id', name: 'on hold', color: 'grey' });
     */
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
    /**
     * Deletes a personal label and removes it from every task. The tasks are kept.
     *
     * @throws {TodoistError} When `labelId` is missing. With `status` 404 when the label does not exist.
     */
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
     * Returns the names of the labels on active tasks (all pages), or at most `limit` names. They are plain strings,
     * not `Label` objects: shared labels have no ID or color. Names of your personal labels are included unless
     * `omitPersonal` is `true`. Use `getSharedLabelsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `limit` is not a positive integer.
     *
     * @example
     * const names = await todoist.labels.getSharedLabels({ omitPersonal: true, limit: 10 });
     */
    getSharedLabels: async (request: GetSharedLabelsRequest = {}): Promise<string[]> => {
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => labels.getSharedLabelsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the names that `getSharedLabels` returns. For the next page, pass `nextCursor` back as
     * `cursor` with the same `omitPersonal`, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} With `status` 400 when `cursor` or `limit` is not valid.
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
     * has `newName` keeps it once. To rename a personal label, use `updateLabel`: with the name of a personal label,
     * this method changes the tasks but not the label itself.
     *
     * A name that no task has is not an error: nothing changes.
     *
     * @throws {TodoistError} When `name` or `newName` is missing.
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
     * Removes a shared label from **every active task that has it**, for example in shared projects. The tasks are
     * kept. To delete a personal label, use `deleteLabel`: with the name of a personal label, this method takes it off
     * the tasks but does not delete it.
     *
     * A name that no task has is not an error: nothing changes.
     *
     * @param name Name of the label, not an ID: shared labels have none.
     *
     * @throws {TodoistError} When `name` is missing.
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
