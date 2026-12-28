import { HttpClient, Method, pathId, resources } from '../http';
import { mapFilter } from '../mappers/filters';
import { toRawCommandArgs } from '../mappers/sync';
import type { RawFilter, RawSyncResponse, RawSyncWriteResponse } from '../raw';
import {
  TodoistError,
  type CreateFilterRequest,
  type Filter,
  type SyncCommandArgs,
  type UpdateFilterRequest,
} from '../types';
import { createUuid, toForm } from './sync';

/** Same order as the apps: by key, compared as text. Filters without one go last. */
const byOrderKey = (a: Filter, b: Filter): number => {
  if (a.orderKey === b.orderKey) return 0;
  if (a.orderKey === null) return 1;
  if (b.orderKey === null) return -1;
  return a.orderKey < b.orderKey ? -1 : 1;
};

/** The REST API can only delete filters. Everything else goes through `/sync`. */
export const createFiltersResource = (http: HttpClient) => {
  const sync = (fields: Record<string, unknown>) =>
    http.callTodoistApi<RawSyncResponse & RawSyncWriteResponse>({
      resource: resources.sync,
      method: Method.Post,
      body: toForm({ resource_types: ['filters'], ...fields }),
    });

  /**
   * Returns every filter, by ID, after running `commands`. A full sync can be out of date in big accounts, so an
   * incremental one follows to get the latest changes.
   */
  const readFilters = async (commands?: object[]) => {
    const full = await sync({ sync_token: '*', commands });
    const status = Object.values(full.sync_status ?? {})[0];
    if (commands && status !== 'ok') {
      const error = status as Exclude<typeof status, 'ok'>;
      throw http.toApiError(error, error?.http_code);
    }
    const changes = await sync({ sync_token: full.sync_token });

    const filters = new Map<string, RawFilter>();
    for (const filter of [...(full.filters ?? []), ...(changes.filters ?? [])]) filters.set(filter.id, filter);
    return { filters, tempIds: full.temp_id_mapping ?? {} };
  };

  const findFilter = (filters: Map<string, RawFilter>, id: string | undefined, method: string): Filter => {
    const filter = id === undefined ? undefined : filters.get(id);
    if (!filter) {
      throw new TodoistError(`Todoist accepted ${method} but did not return the filter`);
    }
    return mapFilter(filter);
  };

  return {
    /**
     * Returns every saved filter, sorted by `orderKey`. To get the tasks of a filter, pass its `query` to
     * `tasks.getTasksByFilter`.
     *
     * The API has no pages for filters. This method makes two requests to `/sync`, which allows 100 full syncs per user
     * every 15 minutes: to keep a copy up to date, use `sync.read`.
     */
    getFilters: async (): Promise<Filter[]> => {
      const { filters } = await readFilters();
      return [...filters.values()]
        .map(mapFilter)
        .filter(({ isDeleted }) => !isDeleted)
        .sort(byOrderKey);
    },
    /**
     * Creates a saved filter and returns it. Makes two requests to `/sync`. To create many, use `sync.write`.
     *
     * @throws {TodoistError} When `name` or `query` is missing. With `status` when Todoist rejects the filter: for
     * example, when the limit of filters of the user's plan is reached.
     *
     * @example
     * const filter = await todoist.filters.createFilter({ name: 'Urgent', query: 'p1 & today', color: 'berry_red' });
     */
    createFilter: async (request: CreateFilterRequest): Promise<Filter> => {
      if (!request?.name) {
        throw new TodoistError('name is required to createFilter');
      }
      if (!request.query) {
        throw new TodoistError('query is required to createFilter');
      }

      // `undefined` fields are omitted when the command is serialized.
      const args: SyncCommandArgs['filter_add'] = {
        name: request.name,
        query: request.query,
        description: request.description,
        color: request.color,
        isFavorite: request.isFavorite,
        orderKey: request.orderKey,
      };
      const tempId = createUuid();
      const { filters, tempIds } = await readFilters([
        { type: 'filter_add', uuid: createUuid(), temp_id: tempId, args: toRawCommandArgs({ ...args }) },
      ]);
      return findFilter(filters, tempIds[tempId], 'createFilter');
    },
    /**
     * Updates a saved filter and returns it. Omitted fields keep their value; at least one is required. Makes two
     * requests to `/sync`. To update many, use `sync.write`.
     *
     * @throws {TodoistError} When `filterId` is missing or there is no field to update. With `status` 400 when Todoist
     * rejects the change: `errorTag` is `FILTER_NOT_FOUND` when the filter does not exist.
     *
     * @example
     * const filter = await todoist.filters.updateFilter({ filterId: 'filter-id', query: '(p1 | p2) & today' });
     */
    updateFilter: async (request: UpdateFilterRequest): Promise<Filter> => {
      if (!request?.filterId) {
        throw new TodoistError('filterId is required to updateFilter');
      }

      // `undefined` fields are omitted when the command is serialized.
      const fields: Omit<SyncCommandArgs['filter_update'], 'id'> = {
        name: request.name,
        query: request.query,
        description: request.description,
        color: request.color,
        isFavorite: request.isFavorite,
        orderKey: request.orderKey,
      };
      if (Object.values(fields).every((value) => value === undefined)) {
        throw new TodoistError('name, query, description, color, isFavorite or orderKey is required to updateFilter');
      }

      const { filters } = await readFilters([
        { type: 'filter_update', uuid: createUuid(), args: toRawCommandArgs({ id: request.filterId, ...fields }) },
      ]);
      return findFilter(filters, request.filterId, 'updateFilter');
    },
    /**
     * Deletes a saved filter. Its tasks are kept.
     *
     * @throws {TodoistError} When `filterId` is missing. With `status` 404 when the filter does not exist.
     */
    deleteFilter: async (filterId: string): Promise<void> => {
      if (!filterId) {
        throw new TodoistError('filterId is required to deleteFilter');
      }

      await http.callTodoistApi({
        resource: `${resources.filters}/${pathId(filterId)}`,
        method: Method.Delete,
      });
    },
  };
};
