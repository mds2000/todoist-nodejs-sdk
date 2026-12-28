import { HttpClient } from './http';
import { createActivitiesResource } from './resources/activities';
import { createCommentsResource } from './resources/comments';
import { createFiltersResource } from './resources/filters';
import { createFoldersResource } from './resources/folders';
import { createHelpersResource } from './resources/helpers';
import { createLabelsResource } from './resources/labels';
import { createProjectsResource } from './resources/projects';
import { createRemindersResource } from './resources/reminders';
import { createSectionsResource } from './resources/sections';
import { createSyncResource } from './resources/sync';
import { createTasksResource } from './resources/tasks';
import { createUploadsResource } from './resources/uploads';
import { createUserResource } from './resources/user';
import { createWorkspacesResource } from './resources/workspaces';
import type { TodoistArgs } from './types';

export * from './types';

/**
 * Client for the Todoist API. Its methods are grouped by resource, and all of them throw `TodoistError` when they fail.
 *
 * @example
 * const todoist = new Todoist({ apiKey: 'your-api-token' });
 * const tasks = await todoist.tasks.getTasksByFilter({ query: 'today' });
 */
export class Todoist {
  public readonly user: ReturnType<typeof createUserResource>;
  public readonly projects: ReturnType<typeof createProjectsResource>;
  public readonly sections: ReturnType<typeof createSectionsResource>;
  public readonly labels: ReturnType<typeof createLabelsResource>;
  public readonly filters: ReturnType<typeof createFiltersResource>;
  public readonly comments: ReturnType<typeof createCommentsResource>;
  public readonly tasks: ReturnType<typeof createTasksResource>;
  public readonly reminders: ReturnType<typeof createRemindersResource>;
  public readonly uploads: ReturnType<typeof createUploadsResource>;
  public readonly activities: ReturnType<typeof createActivitiesResource>;
  public readonly workspaces: ReturnType<typeof createWorkspacesResource>;
  public readonly folders: ReturnType<typeof createFoldersResource>;
  public readonly sync: ReturnType<typeof createSyncResource>;
  /** Common jobs that need several requests. The methods of the other groups make one, or one per page. */
  public readonly helpers: ReturnType<typeof createHelpersResource>;

  constructor(args: TodoistArgs) {
    const http = new HttpClient(args);
    this.user = createUserResource(http);
    this.projects = createProjectsResource(http);
    this.sections = createSectionsResource(http);
    this.labels = createLabelsResource(http);
    this.filters = createFiltersResource(http);
    this.comments = createCommentsResource(http);
    this.tasks = createTasksResource(http);
    this.reminders = createRemindersResource(http);
    this.uploads = createUploadsResource(http);
    this.activities = createActivitiesResource(http);
    this.workspaces = createWorkspacesResource(http);
    this.folders = createFoldersResource(http);
    this.sync = createSyncResource(http);
    this.helpers = createHelpersResource(this, http);
  }
}
