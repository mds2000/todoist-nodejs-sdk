import { HttpClient, Method, pathId, resources } from '../http';
import { mapWorkspace, mapWorkspaceSummary } from '../mappers/workspaces';
import type { RawWorkspace, RawWorkspaceSummary } from '../raw';
import { TodoistError, type Workspace, type WorkspaceSummary } from '../types';

export const createWorkspacesResource = (http: HttpClient) => ({
  /**
   * Returns every workspace (team) that you are a member of. The API returns them all at once, without pages, and with
   * fewer fields: use `getWorkspaceById` for your role, the counts, the invitations and the logos. An empty array when
   * you only have personal projects.
   */
  getWorkspaces: async (): Promise<WorkspaceSummary[]> => {
    const response = await http.callTodoistApi<RawWorkspaceSummary[]>({
      resource: resources.workspaces,
      method: Method.Get,
    });
    return response.map(mapWorkspaceSummary);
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
