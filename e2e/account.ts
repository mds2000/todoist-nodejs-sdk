// Decides whether the tests can run, and deletes what they create. The check does not use the SDK, which is what the
// tests put to the test, and it only reads.
import type { Todoist } from '../index';

/** Every object that the tests create has a name that starts with this. */
export const PREFIX = 'sdk-e2e-';

const TEAM = 'Test team';

/** Features that depend on the plan of the user. */
export type PlanFeature = 'durations' | 'deadlines' | 'reminders';

export interface E2EContext {
  workspaceId: string;
  plan: Record<PlanFeature, boolean>;
}

const request = async (path: string, token: string, init: RequestInit = {}): Promise<any> => {
  const response = await fetch(`https://api.todoist.com/api/v1/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Todoist answered ${response.status} to /${path}`);
  return response.json();
};

/** Throws unless the token belongs to the test account. Nothing is created before this passes. */
export const checkAccount = async (token: string | undefined, userId: string | undefined): Promise<E2EContext> => {
  if (!token) throw new Error('TODOIST_API_KEY is not set. Put the token of a TEST account in .env');

  const [user, workspaces] = await Promise.all([request('user', token), request('workspaces', token)]);
  if (!user?.id || !Array.isArray(workspaces)) throw new Error('Unexpected answer from Todoist');

  const teams = workspaces.filter(({ name }) => String(name).trim().toLowerCase() === TEAM.toLowerCase());
  if (teams.length !== 1) {
    throw new Error(`The account needs one workspace named "${TEAM}", and it has ${teams.length}. Is it the test one?`);
  }
  if (!userId) {
    throw new Error(
      `TODOIST_E2E_USER_ID is not set. The token belongs to user ${user.id}. ` +
        `If that is your TEST account, add this line to .env: TODOIST_E2E_USER_ID=${user.id}`,
    );
  }
  if (String(user.id) !== userId) {
    throw new Error(`The token belongs to user ${user.id}, not to TODOIST_E2E_USER_ID (${userId})`);
  }

  const { user_plan_limits: limits } = await request('sync', token, {
    method: 'POST',
    body: new URLSearchParams({ sync_token: '*', resource_types: '["user_plan_limits"]' }),
  });
  if (!limits?.current) throw new Error('Todoist did not return the limits of the plan');
  const { durations, deadlines, reminders } = limits.current;
  return {
    workspaceId: String(teams[0].id),
    plan: { durations: Boolean(durations), deadlines: Boolean(deadlines), reminders: Boolean(reminders) },
  };
};

/** Deletes everything named with `PREFIX`, also from runs that were interrupted. Returns how many objects it found. */
export const deleteLeftovers = async (todoist: Todoist, workspaceId: string): Promise<number> => {
  const isOurs = (item: { name?: string; content?: string }) => (item.name ?? item.content ?? '').startsWith(PREFIX);

  const active = (await todoist.projects.getProjects()).filter(isOurs);
  const archived = (await todoist.projects.getArchivedProjects()).filter(isOurs);
  // Deleting a project also deletes its sub-projects, which are then missing.
  const ignoreMissing = (error: { status?: number }) => {
    if (error.status !== 404) throw error;
  };
  for (const project of active) {
    // Todoist only deletes a workspace project when it is archived.
    if (project.workspaceId) await todoist.projects.archiveProject(project.id);
    await todoist.projects.deleteProject(project.id).catch(ignoreMissing);
  }
  for (const project of archived) await todoist.projects.deleteProject(project.id).catch(ignoreMissing);

  const folders = (await todoist.folders.getFolders({ workspaceId })).filter(isOurs);
  for (const folder of folders) await todoist.folders.deleteFolder(folder.id);
  const labels = (await todoist.labels.getLabels()).filter(isOurs);
  for (const label of labels) await todoist.labels.deleteLabel(label.id);
  const filters = (await todoist.filters.getFilters()).filter(isOurs);
  for (const filter of filters) await todoist.filters.deleteFilter(filter.id);
  const tasks = (await todoist.tasks.getTasks()).filter(isOurs);
  for (const task of tasks) await todoist.tasks.deleteTask(task.id).catch(ignoreMissing);

  return [active, archived, folders, labels, filters, tasks].flat().length;
};
