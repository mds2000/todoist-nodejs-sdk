import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapFolder } from '../mappers/folders';
import { collectAllPages } from '../pagination';
import type { BodyKeys, QueryKeys, RawFolder, RawPage } from '../raw';
import {
  TodoistError,
  type CreateFolderRequest,
  type Folder,
  type GetFoldersPageRequest,
  type GetFoldersRequest,
  type Paginated,
  type UpdateFolderRequest,
} from '../types';

export const createFoldersResource = (http: HttpClient) => {
  const folders = {
    /**
     * Returns every folder of a workspace (all pages), or at most `limit` folders. Use `getFoldersPage` to fetch them
     * page by page.
     *
     * @throws {TodoistError} When `workspaceId` is missing or `limit` is not a positive integer. With `status` when you
     * cannot see the workspace.
     *
     * @example
     * const [workspace] = await todoist.workspaces.getWorkspaces();
     * const folders = workspace ? await todoist.folders.getFolders({ workspaceId: workspace.id }) : [];
     */
    getFolders: async (request: GetFoldersRequest): Promise<Folder[]> => {
      if (!request?.workspaceId) {
        throw new TodoistError('workspaceId is required to getFolders');
      }

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => folders.getFoldersPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the folders of a workspace. For the next page, pass `nextCursor` back as `cursor` with the
     * same `workspaceId`, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `workspaceId` is missing. With `status` 400 when `cursor` or `limit` is not valid.
     */
    getFoldersPage: async (request: GetFoldersPageRequest): Promise<Paginated<Folder>> => {
      if (!request?.workspaceId) {
        throw new TodoistError('workspaceId is required to getFoldersPage');
      }

      const response = await http.callTodoistApi<RawPage<RawFolder>>({
        resource: resources.folders,
        method: Method.Get,
        query: {
          workspace_id: request.workspaceId,
          cursor: request.cursor,
          limit: request.limit,
        } satisfies QueryKeys<'get_folders_api_v1_folders_get'>,
      });
      return mapPage(response, mapFolder);
    },
    /**
     * Returns one folder. The `folderId` of a project is its ID.
     *
     * @throws {TodoistError} When `folderId` is missing. With `status` 404 when the folder does not exist.
     */
    getFolderById: async (folderId: string): Promise<Folder> => {
      if (!folderId) {
        throw new TodoistError('folderId is required to getFolderById');
      }

      const response = await http.callTodoistApi<RawFolder>({
        resource: `${resources.folders}/${pathId(folderId)}`,
        method: Method.Get,
      });
      return mapFolder(response);
    },
    /**
     * Creates an empty folder in a workspace and returns it.
     *
     * @throws {TodoistError} When `name` or `workspaceId` is missing. With `status` when Todoist rejects the folder: for
     * example, when the limit of folders of the workspace's plan is reached.
     *
     * @example
     * const folder = await todoist.folders.createFolder({ name: 'Design', workspaceId: 'workspace-id' });
     */
    createFolder: async (request: CreateFolderRequest): Promise<Folder> => {
      if (!request?.name) {
        throw new TodoistError('name is required to createFolder');
      }
      if (!request.workspaceId) {
        throw new TodoistError('workspaceId is required to createFolder');
      }

      const response = await http.callTodoistApi<RawFolder>({
        resource: resources.folders,
        method: Method.Post,
        // `undefined` fields are omitted when the body is serialized.
        body: {
          name: request.name,
          workspace_id: request.workspaceId,
          default_order_key: request.defaultOrderKey,
        } satisfies BodyKeys<'create_folder_api_v1_folders_post'>,
      });
      return mapFolder(response);
    },
    /**
     * Updates a folder and returns it. Omitted fields keep their value; at least one is required.
     *
     * @throws {TodoistError} When `folderId` is missing or there is no field to update. With `status` 404 when the
     * folder does not exist.
     *
     * @example
     * const folder = await todoist.folders.updateFolder({ folderId: 'folder-id', name: 'Product design' });
     */
    updateFolder: async (request: UpdateFolderRequest): Promise<Folder> => {
      if (!request?.folderId) {
        throw new TodoistError('folderId is required to updateFolder');
      }

      // `undefined` fields are omitted when the body is serialized.
      const body = {
        name: request.name,
        default_order_key: request.defaultOrderKey,
      } satisfies BodyKeys<'update_folder_api_v1_folders__folder_id__post'>;
      if (Object.values(body).every((value) => value === undefined)) {
        throw new TodoistError('name or defaultOrderKey is required to updateFolder');
      }

      const response = await http.callTodoistApi<RawFolder>({
        resource: `${resources.folders}/${pathId(request.folderId)}`,
        method: Method.Post,
        body,
      });
      return mapFolder(response);
    },
    /**
     * Deletes a folder. Its projects are kept: they move out of the folder.
     *
     * Deleting a folder again does not fail.
     *
     * @throws {TodoistError} When `folderId` is missing.
     */
    deleteFolder: async (folderId: string): Promise<void> => {
      if (!folderId) {
        throw new TodoistError('folderId is required to deleteFolder');
      }

      await http.callTodoistApi({
        resource: `${resources.folders}/${pathId(folderId)}`,
        method: Method.Delete,
      });
    },
  };
  return folders;
};
