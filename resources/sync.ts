import { HttpClient, Method, resources } from '../http';
import { mapSyncRead, toRawCommandArgs } from '../mappers/sync';
import type { RawSyncResponse, RawSyncWriteResponse } from '../raw';
import {
  TodoistError,
  type SyncCommand,
  type SyncCommandResult,
  type SyncCommandType,
  type SyncReadRequest,
  type SyncReadResult,
  type SyncResourceType,
  type SyncWriteResult,
} from '../types';
import { validateFilters } from '../validation';

/** Most commands that the API accepts in one request. */
const MAX_COMMANDS = 100;

/** `notes` also returns the comments of projects, in `project_notes`. */
const RAW_RESOURCE_TYPES: Record<SyncResourceType, string> = {
  tasks: 'items',
  projects: 'projects',
  sections: 'sections',
  labels: 'labels',
  comments: 'notes',
  reminders: 'reminders',
  filters: 'filters',
  user: 'user',
};

/** Node.js 18 has no global `crypto`. The UUID only has to be unique among the commands of a user, not secret. */
export const createUuid = (): string =>
  globalThis.crypto?.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });

/** The endpoint takes a form whose values are JSON. */
export const toForm = (fields: Record<string, unknown>): URLSearchParams =>
  new URLSearchParams(
    Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
  );

export const createSyncResource = (http: HttpClient) => {
  const sync = {
    /**
     * Returns several kinds of data in one request: everything the first time, and only what changed since then when
     * you pass the `syncToken` of the previous result. The SDK does not store the token or your copy of the data.
     *
     * Check `fullSync` before you apply the result: when Todoist does not recognize the `syncToken`, it does not fail,
     * it returns everything again.
     *
     * Only active data is returned in a full sync. In a big account it can be slightly out of date: make another call
     * with its `syncToken` to get the latest changes. Todoist allows 1000 incremental and 100 full syncs per user every
     * 15 minutes.
     *
     * @throws {TodoistError} When `resourceTypes` is missing, empty or has an unknown type, or `syncToken` is empty.
     *
     * @example
     * const first = await todoist.sync.read({ resourceTypes: ['tasks', 'projects'] });
     * // Later: only what changed
     * const changes = await todoist.sync.read({ resourceTypes: ['tasks', 'projects'], syncToken: first.syncToken });
     * const deletedIds = changes.tasks.filter((task) => task.isDeleted).map((task) => task.id);
     */
    read: async (request: SyncReadRequest): Promise<SyncReadResult> => {
      if (!request?.resourceTypes?.length) {
        throw new TodoistError('resourceTypes is required to read');
      }
      const unknown = request.resourceTypes.find((type) => !Object.hasOwn(RAW_RESOURCE_TYPES, type));
      if (unknown !== undefined) {
        throw new TodoistError(`Unknown resource type in read: ${unknown}`);
      }
      validateFilters(request, ['syncToken'], 'read');

      const response = await http.callTodoistApi<RawSyncResponse>({
        resource: resources.sync,
        method: Method.Post,
        body: toForm({
          sync_token: request.syncToken ?? '*',
          resource_types: request.resourceTypes.map((type) => RAW_RESOURCE_TYPES[type]),
        }),
      });
      return mapSyncRead(response);
    },
    /**
     * Sends up to 100 changes in one request. Todoist applies them in order.
     *
     * **A command that fails does not throw**: the ones before it stay applied and the ones after it still run. Check
     * `ok`, and `results` for the error of each command. A command that uses the `tempId` of one that failed also runs:
     * the subtask of a task that failed is created without a parent.
     *
     * When the whole request fails with 500 or 503, or there is no response, some commands may have been applied. To
     * retry without repeating them, set the `uuid` of each command yourself and send the same ones again.
     *
     * @throws {TodoistError} When there are no commands or more than 100, a command has no `type`, or two have the same
     * `uuid`. With `status` when Todoist rejects the whole request.
     *
     * @example
     * const result = await todoist.sync.write([
     *   { type: 'project_add', tempId: 'moving', args: { name: 'Moving house' } },
     *   { type: 'item_add', args: { content: 'Pack', projectId: 'moving' } },
     * ]);
     * console.log(result.tempIdMapping.moving); // real ID of the project
     * for (const { type, error } of result.results) {
     *   if (error) console.log(`${type} failed: ${error.message}`);
     * }
     */
    write: async <Types extends readonly (SyncCommandType | (string & {}))[]>(
      // A tuple, so that the arguments of each command are checked against its own type.
      request: readonly [...{ [Index in keyof Types]: SyncCommand<Types[Index]> }],
    ): Promise<SyncWriteResult> => {
      const commands = request as unknown as readonly SyncCommand<string>[];
      if (!commands?.length) {
        throw new TodoistError('commands is required to write');
      }
      if (commands.length > MAX_COMMANDS) {
        throw new TodoistError(`commands must be at most ${MAX_COMMANDS} in write`);
      }
      if (commands.some((command) => !command?.type)) {
        throw new TodoistError('type is required in every command to write');
      }

      const tempIds = new Set(commands.map(({ tempId }) => tempId));
      const rawCommands = commands.map((command) => ({
        type: command.type,
        uuid: command.uuid || createUuid(),
        // The guide says that it is optional, but the API rejects a command that creates something without one.
        temp_id: command.tempId || (command.type.endsWith('_add') ? createUuid() : undefined),
        args: toRawCommandArgs(command.args ?? {}),
      }));
      if (new Set(rawCommands.map(({ uuid }) => uuid)).size < rawCommands.length) {
        throw new TodoistError('Every command to write needs a different uuid');
      }

      const response = await http.callTodoistApi<RawSyncWriteResponse>({
        resource: resources.sync,
        method: Method.Post,
        body: toForm({ commands: rawCommands }),
      });

      const results = rawCommands.map(({ uuid, type }): SyncCommandResult => {
        const status = response.sync_status?.[uuid];
        // Commands that run in the background return an `operation` instead of `ok`.
        if (status === 'ok' || (typeof status === 'object' && status !== null && 'operation' in status)) {
          return { uuid, type, ok: true };
        }
        return { uuid, type, ok: false, error: http.toApiError(status, status?.http_code) };
      });
      const failedTempIds = new Set(rawCommands.filter((_command, index) => !results[index]?.ok).map((c) => c.temp_id));
      return {
        ok: results.every(({ ok }) => ok),
        results,
        // Only the IDs of the caller, not the generated ones. Todoist also sends an ID for commands that failed.
        tempIdMapping: Object.fromEntries(
          Object.entries(response.temp_id_mapping ?? {}).filter(
            ([tempId]) => tempIds.has(tempId) && !failedTempIds.has(tempId),
          ),
        ),
      };
    },
  };
  return sync;
};
