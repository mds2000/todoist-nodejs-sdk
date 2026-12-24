import { HttpClient, Method, pathId, resources } from '../http';
import { mapWorkspace } from '../mappers/workspaces';
import type { RawWorkspace } from '../raw';
import { TodoistError, type Workspace } from '../types';

export const createWorkspacesResource = (http: HttpClient) => ({
  /**
   * Returns every workspace (team) that you are a member of. The API returns them all at once, without pages. An empty
   * array when you only have personal projects.
   */
  getWorkspaces: async (): Promise<Workspace[]> => {
    const response = await http.callTodoistApi<RawWorkspace[]>({
      resource: resources.workspaces,
      method: Method.Get,
    });
    return response.map(mapWorkspace);
  },
  /**
   * Returns one workspace. The `workspaceId` of a project is its ID.
   *
   * @throws {TodoistError} When `workspaceId` is missing. With `status` 403 when you are not a member of the workspace,
   * and 404 when it does not exist.
   */
  getWorkspaceById: async (workspaceId: string): Promise<Workspace> => {
    if (!workspaceId) {
      throw new TodoistError('workspaceId is required to getWorkspaceById');
    }

    const response = await http.callTodoistApi<RawWorkspace>({
      resource: `${resources.workspaces}/${pathId(workspaceId)}`,
      method: Method.Get,
    });
    return mapWorkspace(response);
  },
});
