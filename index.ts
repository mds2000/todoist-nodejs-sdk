import { HttpClient } from './http';
import { createLabelsResource } from './resources/labels';
import { createProjectsResource } from './resources/projects';
import { createRemindersResource } from './resources/reminders';
import { createSectionsResource } from './resources/sections';
import { createTasksResource } from './resources/tasks';
import type { TodoistArgs } from './types';

export * from './types';

export class Todoist {
  public readonly projects: ReturnType<typeof createProjectsResource>;
  public readonly sections: ReturnType<typeof createSectionsResource>;
  public readonly labels: ReturnType<typeof createLabelsResource>;
  public readonly tasks: ReturnType<typeof createTasksResource>;
  public readonly reminders: ReturnType<typeof createRemindersResource>;

  constructor(args: TodoistArgs) {
    const http = new HttpClient(args);
    this.projects = createProjectsResource(http);
    this.sections = createSectionsResource(http);
    this.labels = createLabelsResource(http);
    this.tasks = createTasksResource(http);
    this.reminders = createRemindersResource(http);
  }
}
