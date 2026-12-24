import type { ListRequest, PaginationRequest } from './common';

/** Group of projects inside a workspace. Personal projects have no folders. */
export interface Folder {
  id: string;
  name: string;
  workspaceId: string;
  /**
   * Position in the shared order of the workspace, among its folders and projects, which sort by comparing keys as text.
   * `null` until Todoist assigns it.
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
  /**
   * Position among the folders and projects of the workspace, which sort by comparing keys as text. Only `0-9`, `A-Z`
   * and `a-z`. Omit it to add the folder at the bottom.
   */
  defaultOrderKey?: string;
}

/** Besides `folderId`, at least one field is required. */
export interface UpdateFolderRequest {
  folderId: string;
  name?: string;
  /**
   * Position among the folders and projects of the workspace, which sort by comparing keys as text. Only `0-9`, `A-Z`
   * and `a-z`.
   */
  defaultOrderKey?: string;
}
