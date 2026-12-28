import type { ListRequest, PaginationRequest } from './common';

/** Group of projects inside a workspace. Personal projects have no folders. */
export interface Folder {
  id: string;
  name: string;
  workspaceId: string;
  /**
   * Position in the shared order of the workspace, among its folders and projects, which sort by comparing keys as text.
   * Todoist assigns it: the API ignores the key sent when a folder is created or updated. `null` until it is assigned.
   */
  defaultOrderKey: string | null;
  isDeleted: boolean;
}

export interface GetFoldersRequest extends ListRequest {
  workspaceId: string;
}

export interface GetFoldersPageRequest extends Omit<GetFoldersRequest, 'limit'>, PaginationRequest {}

export interface CreateFolderRequest {
  name: string;
  workspaceId: string;
}

export interface UpdateFolderRequest {
  folderId: string;
  name: string;
}
