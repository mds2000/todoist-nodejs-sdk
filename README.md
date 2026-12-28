# Todoist Node.js SDK

[![npm version](https://badge.fury.io/js/todoist-nodejs-sdk.svg)](https://badge.fury.io/js/todoist-nodejs-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> **🚧 Work in Progress**: This SDK is actively being developed and will be continuously updated to provide comprehensive coverage of the entire Todoist API. New endpoints and features are being added regularly. Check the [changelog](CHANGELOG.md) for the latest updates!

An unofficial, lightweight TypeScript/JavaScript SDK for integrating with the Todoist API in Node.js applications.

## Installation

```bash
npm install todoist-nodejs-sdk
```

## Quick Start

### 1. Get Your API Token

1. Open the [Developer tab of the Todoist settings](https://app.todoist.com/app/settings/integrations/developer)
2. Copy your API token

### 2. Basic Usage

```typescript
import { Todoist } from 'todoist-nodejs-sdk';

// Initialize the SDK
const todoist = new Todoist({
  apiKey: 'your-api-token-here',
});

// Get every project (walks all pages for you)
const projects = await todoist.projects.getProjects();
console.log('Your projects:', projects);

// Get a specific project
const project = await todoist.projects.getProjectById('project-id');
console.log('Project details:', project);
```

## Usage Examples

### Today view (tasks due today + overdue)

```typescript
// Walks every cursor page and returns Task[]
const today = await todoist.tasks.getTasksByFilter({ query: 'today | overdue' });

for (const task of today) {
  console.log(task.content, task.due?.date, task.priority); // priority: 1 = normal … 4 = urgent
}
```

### Authenticated user

```typescript
// Check a token and get your own user ID
const user = await todoist.user.getUser();
console.log(user.id, user.email, user.fullName, user.tzInfo.timezone);
```

`getUser` throws a `TodoistError` with `status` 401 when the token is not valid. The API token and other credentials that the API sends are never part of the result.

```typescript
// Completed tasks, karma, goals and streaks
const stats = await todoist.user.getProductivityStats();
for (const day of stats.daysItems) {
  console.log(day.date, `${day.totalCompleted}/${stats.goals.dailyGoal}`);
}
console.log(stats.karma, stats.goals.currentDailyStreak.count);
```

`daysItems` covers the last 7 days and `weekItems` the last 4 weeks. Weekly statistics are only available on the Pro and Business plans.

### Pagination

List endpoints are cursor-paginated by the Todoist API v1. The SDK hides that by default:

- **List methods** (`getTasks`, `getTasksByFilter`, `getCompletedTasks`, `getProjects`, `getArchivedProjects`, `searchProjects`, `getProjectColaborators`, `getSections`, `getArchivedSections`, `searchSections`, `getLabels`, `searchLabels`, `getSharedLabels`, `getComments`, `getReminders`, `getActivities`, `getFolders`) walk every page and return a plain array. Pass `limit` to get at most that many results.
- **`*Page` methods** (`getTasksPage`, `getTasksByFilterPage`, `getCompletedTasksPage`, `getProjectsPage`, `getArchivedProjectsPage`, `searchProjectsPage`, `getProjectColaboratorsPage`, `getSectionsPage`, `getArchivedSectionsPage`, `searchSectionsPage`, `getLabelsPage`, `searchLabelsPage`, `getSharedLabelsPage`, `getCommentsPage`, `getRemindersPage`, `getActivitiesPage`, `getFoldersPage`) return a single page, for when you want to paginate yourself:

```typescript
type Paginated<T> = {
  results: T[];
  nextCursor: string | null; // null when there are no more pages
};

// Fetch page by page (limit is the page size: 50 by default, max 200)
let cursor: string | undefined;
do {
  const page = await todoist.tasks.getTasksByFilterPage({ query: 'today | overdue', limit: 100, cursor });
  console.log(page.results.length);
  cursor = page.nextCursor ?? undefined;
} while (cursor);
```

Only an omitted or `undefined` filter means "no filter". An empty ID or label, such as `getTasks({ projectId: '' })`, throws a `TodoistError`, and `getTasks({ ids: [] })` returns no tasks without calling the API.

### Search by name

```typescript
// Case-insensitive. `*` is a wildcard; without it, the query must match the whole name
const clientProjects = await todoist.projects.searchProjects({ query: 'Client *' });
const weekSections = await todoist.sections.searchSections({ query: 'Week *', projectId: 'project-id' });
const reviewLabels = await todoist.labels.searchLabels({ query: '*-review' });

// Write \* for a literal asterisk (the backslash is doubled in a JavaScript string)
const drafts = await todoist.projects.searchProjects({ query: 'Draft\\*' });
```

Projects and sections are searched among the active ones only. A query has 1024 characters at most.

### Labels

```typescript
// Every personal label
const labels = await todoist.labels.getLabels();
// [{ id, name, color, orderKey, isFavorite }, ...]

// Or one page at a time
const { results, nextCursor } = await todoist.labels.getLabelsPage({ limit: 50 });

// Get a specific label
const label = await todoist.labels.getLabelById('label-id');

// Create a label
const newLabel = await todoist.labels.createLabel({
  name: 'errands',
  color: 'berry_red',
  isFavorite: true,
});

// Update a label (only the fields you pass change)
const updatedLabel = await todoist.labels.updateLabel({
  labelId: 'label-id',
  isFavorite: false,
});

// Delete a label (also removes it from every task)
await todoist.labels.deleteLabel('label-id');
```

Shared labels, such as the ones that collaborators add to tasks in shared projects, only have a name:

```typescript
// Names of the labels on active tasks, without your personal labels
const sharedLabels = await todoist.labels.getSharedLabels({ omitPersonal: true });
// ['errands', 'waiting', ...]

// Rename or remove a shared label. Both change every active task that has it, for example in shared projects
await todoist.labels.renameSharedLabel({ name: 'waiting', newName: 'follow-up' });
await todoist.labels.removeSharedLabel('errands');
```

### Filters

```typescript
// Every saved filter
const filters = await todoist.filters.getFilters();

// Tasks of a saved filter
const filterTasks = await todoist.tasks.getTasksByFilter({ query: filters[0].query });

// Create a filter
const newFilter = await todoist.filters.createFilter({
  name: 'Urgent',
  query: 'p1 & today',
  color: 'berry_red',
  isFavorite: true,
});

// Update a filter (only the fields you pass change)
const updatedFilter = await todoist.filters.updateFilter({
  filterId: 'filter-id',
  query: '(p1 | p2) & today',
});

// Delete a filter (its tasks are kept)
await todoist.filters.deleteFilter('filter-id');
```

The number of filters depends on the plan of the user. Todoist saves `query` without checking that it is valid. The first three methods make two requests to `/sync` each: to change many filters at once, use [`sync.write`](#sync).

### Comments

```typescript
// Every comment of a task (or of a project, with projectId instead of taskId)
const comments = await todoist.comments.getComments({ taskId: 'task-id' });

// Add a comment. Pass exactly one of taskId and projectId
const comment = await todoist.comments.createComment({
  taskId: 'task-id',
  content: 'The agenda is **ready**',
  attachment: {
    fileName: 'agenda.pdf',
    fileType: 'application/pdf',
    fileUrl: 'https://example.com/agenda.pdf',
  },
});

// Get, edit and delete a comment
const sameComment = await todoist.comments.getCommentById(comment.id);
await todoist.comments.updateComment({ commentId: comment.id, content: 'The agenda has changed' });
await todoist.comments.deleteComment(comment.id);
```

### Project Management

```typescript
// Get every project
const projects = await todoist.projects.getProjects();

// Get every archived project
const archivedProjects = await todoist.projects.getArchivedProjects();

// Create a new project
const newProject = await todoist.projects.createProject({
  name: 'My New Project',
  description: 'A project for organizing tasks',
  color: 'blue',
  isFavorite: true,
});

// Update a project
const updatedProject = await todoist.projects.updateProject({
  projectId: 'project-id',
  name: 'Updated Project Name',
  description: 'Updated description',
  isFavorite: false,
});

// Archive a project, and make it active again
const archivedProject = await todoist.projects.archiveProject('project-id');
const activeProject = await todoist.projects.unarchiveProject('project-id');

// Delete a project and all of its sections and tasks
await todoist.projects.deleteProject('project-id');

// Get every collaborator of a project
const collaborators = await todoist.projects.getProjectColaborators({
  projectId: 'project-id',
});

// Get project permissions
const permissions = await todoist.projects.getProjectPermissions();
```

### Sections

```typescript
// Get every active section in a project
const sections = await todoist.sections.getSections({ projectId: 'project-id' });

// Archive a section
const archivedSection = await todoist.sections.archiveSection('section-id');

// Get every archived section in a project, most recently archived first
const archivedSections = await todoist.sections.getArchivedSections({ projectId: 'project-id' });

// Make an archived section active again
const activeSection = await todoist.sections.unarchiveSection('section-id');
```

### Task Management

```typescript
// Get every task in a project
const tasks = await todoist.tasks.getTasks({
  projectId: 'project-id',
});

// Get tasks in a section
const sectionTasks = await todoist.tasks.getTasks({
  sectionId: 'section-id',
});

// Get tasks by label
const labeledTasks = await todoist.tasks.getTasks({
  label: 'urgent',
});

// Get specific tasks by IDs
const specificTasks = await todoist.tasks.getTasks({
  ids: ['task-id-1', 'task-id-2'],
});

// Create a new task
const newTask = await todoist.tasks.createTask({
  content: 'Buy groceries',
  description: 'Weekly shopping list',
  projectId: 'project-id',
  priority: 2,
  labels: ['shopping', 'urgent'],
  dueDate: '2024-12-31',
});

// Create a task with a deadline (YYYY-MM-DD; Todoist offers deadlines on the Pro and Business plans)
const taskWithDeadline = await todoist.tasks.createTask({
  content: 'File taxes',
  dueDate: '2025-04-01',
  deadlineDate: '2025-04-15',
});

// Get a specific task by ID
const task = await todoist.tasks.getTaskById('task-id');

// Get completed tasks (since and until are required, at most 3 months apart)
const completedTasks = await todoist.tasks.getCompletedTasks({
  sortBy: 'completionDate',
  since: '2025-01-01T00:00:00Z',
  until: '2025-02-01T00:00:00Z',
  projectId: 'project-id',
  limit: 10,
});

// Get tasks by filter (at most 20)
const urgentTasks = await todoist.tasks.getTasksByFilter({
  query: '@urgent',
  limit: 20,
});

// Quick add a task
const quickTask = await todoist.tasks.quickAddTask({
  text: 'Call tomorrow',
  note: 'Birthday reminder',
});

// Update a task
const updatedTask = await todoist.tasks.updateTask({
  taskId: 'task-id',
  content: 'Updated task content',
  priority: 4,
  labels: ['updated'],
});

// Remove the deadline of a task (omit deadlineDate to keep it)
await todoist.tasks.updateTask({
  taskId: 'task-id',
  deadlineDate: null,
});

// Move a task to different project
await todoist.tasks.moveTask({
  taskId: 'task-id',
  projectId: 'new-project-id',
});

// Reopen a completed task
await todoist.tasks.reopenTask('task-id');

// Close a task
await todoist.tasks.closeTask('task-id');

// Delete a task
await todoist.tasks.deleteTask('task-id');
```

### Reminders

Which reminders you can add depends on the user's Todoist plan. When the plan does not allow one, the API responds with status 403 and `errorTag` `PREMIUM_ONLY`.

```typescript
// Get every reminder of a task
const reminders = await todoist.reminders.getReminders({ taskId: 'task-id' });

// Remind 30 minutes before the task is due (0 = at the due time). The task needs a due date with a time
const relativeReminder = await todoist.reminders.createReminder({
  type: 'relative',
  taskId: 'task-id',
  minuteOffset: 30,
});

// Remind at a fixed date and time
const absoluteReminder = await todoist.reminders.createReminder({
  type: 'absolute',
  taskId: 'task-id',
  due: { date: '2025-02-12T09:00:00', timezone: 'Europe/Madrid' }, // or { string: 'tomorrow at 9am' }
});

// Update a reminder
const updatedReminder = await todoist.reminders.updateReminder({
  reminderId: 'reminder-id',
  minuteOffset: 0,
});

// Delete a reminder
await todoist.reminders.deleteReminder('reminder-id');
```

### Uploads

Whether uploads are available, and the maximum size of a file, depend on the user's Todoist plan.

```typescript
import { readFile } from 'node:fs/promises';

// Upload a file. It takes a Blob, a File or bytes (Uint8Array or Buffer), not a path
const upload = await todoist.uploads.uploadFile({
  file: await readFile('agenda.pdf'),
  fileName: 'agenda.pdf',
  fileType: 'application/pdf',
});

// Attach it to a comment
await todoist.comments.createComment({
  taskId: 'task-id',
  content: 'The agenda',
  attachment: upload,
});

// Delete an uploaded file. The comments that have it attached can no longer open it
await todoist.uploads.deleteUpload(upload.fileUrl);
```

### Helpers

Common jobs that need several requests. The methods of the other groups make one request, or one per page.

```typescript
import { readFile } from 'node:fs/promises';

// Upload a file and add it to a task (or a project) as a comment
const comment = await todoist.helpers.attachFile({
  taskId: 'task-id',
  file: await readFile('agenda.pdf'),
  fileName: 'agenda.pdf',
  fileType: 'application/pdf',
  content: 'The agenda', // optional: the file name by default
});
```

If Todoist rejects the comment, the uploaded file is deleted.

```typescript
// Create tasks with nested subtasks, in order. Each level takes one request for every 50 tasks
const { ok, tasks } = await todoist.helpers.createTaskTree({
  projectId: 'project-id',
  tasks: [
    {
      content: 'Trip',
      subtasks: [
        { content: 'Book flights', priority: 4 },
        { content: 'Pack', dueString: 'friday', subtasks: [{ content: 'Buy a suitcase' }] },
      ],
    },
  ],
});
console.log(tasks[0]?.id, tasks[0]?.subtasks[0]?.id);
```

A task that fails does not throw. When `ok` is `false`, look for the `error` of each task: its subtasks are not created, and the other tasks are.

```typescript
// Get a whole project as one object
const { project, sections, tasks } = await todoist.helpers.exportProject({
  projectId: 'project-id',
  includeComments: true, // optional
});
tasks[0]?.subtasks; // tasks without a section, as a tree
sections[0]?.tasks; // tasks of each section, also as a tree
```

It has the active tasks and sections. `includeComments` reads the comments of the whole account, because Todoist only lists them one task at a time: it makes one of the 100 full syncs that Todoist allows every 15 minutes.

```typescript
import { writeFile } from 'node:fs/promises';

// Download every file of a project. Also with { sectionId } or { taskId }
const attachments = await todoist.helpers.getAttachments({ projectId: 'project-id' });
for (const { attachment, commentId } of attachments) {
  const file = await todoist.helpers.downloadAttachment(attachment); // Blob
  await writeFile(`${commentId}.download`, Buffer.from(await file.arrayBuffer()));
}
```

With a project or a section, `getAttachments` covers the active tasks, and reads the comments of the whole account like `includeComments` does. `attachment.fileName` has the original name: whoever attached the file chose it, so check it before you use it in a path.

`downloadAttachment` does not work in browsers with files uploaded to Todoist, because their server does not allow it. An attachment can also be a URL of another server: the API token is only sent to Todoist.

### Activity log

What happened to projects, sections, tasks and comments. The user's Todoist plan decides whether the log is available and how many days of history it keeps. The log can be very long, so set a date range or a `limit`.

```typescript
// Tasks completed in January
const completed = await todoist.activities.getActivities({
  objectType: 'task',
  eventType: 'completed',
  dateFrom: '2026-01-01T00:00:00Z',
  dateTo: '2026-02-01T00:00:00Z', // exclusive
});
// [{ objectType: 'task', objectId, eventType: 'completed', eventDate, extraData: { content, ... }, ... }, ...]

// At most 20 events of a project: deleted tasks and added comments
const events = await todoist.activities.getActivities({
  parentProjectId: 'project-id',
  objectEventTypes: [
    { objectType: 'task', eventType: 'deleted' },
    { objectType: 'comment', eventType: 'added' },
  ],
  limit: 20,
});
```

The API calls tasks `item` and comments `note`. The SDK uses `task` and `comment`, both in filters and in results.

### Workspaces and folders

For teams. The `workspaceId` and `folderId` of a project tell where it is.

```typescript
// Every workspace that you are a member of, with the main fields
const workspaces = await todoist.workspaces.getWorkspaces();

// One workspace with every field, such as your role and the number of members
const workspace = await todoist.workspaces.getWorkspaceById('workspace-id');

// Folders of a workspace
const folders = await todoist.folders.getFolders({ workspaceId: workspace.id });

// Create, rename and delete a folder (its projects are kept, outside the folder)
const folder = await todoist.folders.createFolder({ name: 'Design', workspaceId: workspace.id });
await todoist.folders.updateFolder({ folderId: folder.id, name: 'Product design' });
await todoist.folders.deleteFolder(folder.id);

// Create a project in the workspace, move it into a folder, and take it out
const project = await todoist.projects.createProject({ name: 'New logo', workspaceId: workspace.id });
await todoist.projects.updateProject({ projectId: project.id, folderId: 'folder-id' });
await todoist.projects.updateProject({ projectId: project.id, folderId: null });
```

The invite code of a workspace is never part of the result, because anyone who has it can join.

### Sync

`sync` reads and changes many things in one request, through the `/sync` endpoint that the Todoist apps use.

`read` returns everything the first time, and then only what changed. The SDK does not store anything: keep the `syncToken` and your copy of the data.

```typescript
const first = await todoist.sync.read({ resourceTypes: ['tasks', 'projects'] });
// { syncToken, fullSync: true, tasks: [...], projects: [...], ... }

// Later: only what changed since then, including deleted and completed tasks
const changes = await todoist.sync.read({ resourceTypes: ['tasks', 'projects'], syncToken: first.syncToken });
for (const task of changes.tasks) {
  if (task.isDeleted) console.log(`Deleted: ${task.id}`);
}
```

- Check `fullSync` in every result: when it is `true`, replace your copy instead of updating it. Todoist also returns everything when it does not recognize the `syncToken`.
- Deleted objects keep their `id`, but their names and contents are empty. When a project is deleted, its tasks may not be returned: remove them from your copy too.

`write` sends up to 100 commands in one request. They are the ones in the [Todoist Sync guide](https://developer.todoist.com/api/v1/sync/overview.md), with camelCase arguments: a task is an `item` and a comment is a `note`. A `tempId` lets a command use something that an earlier one creates.

```typescript
const result = await todoist.sync.write([
  { type: 'project_add', tempId: 'moving', args: { name: 'Moving house' } },
  { type: 'item_add', args: { content: 'Pack', projectId: 'moving' } },
  { type: 'filter_add', args: { name: 'Urgent', query: 'p1 & today' } },
]);

result.tempIdMapping.moving; // real ID of the project

// A failed command does not throw, and the others are still applied
if (!result.ok) {
  for (const { type, error } of result.results) {
    if (error) console.log(`${type} failed: ${error.message}`);
  }
}
```

To attach a file in `note_add`, pass the result of `uploads.uploadFile`: unlike `createComment`, it does not accept external URLs.

To retry safely after a timeout or a 5xx error, set the `uuid` of each command yourself and send the same ones again: Todoist skips the commands that already succeeded.

### Error Handling

```typescript
import { Todoist, TodoistError } from 'todoist-nodejs-sdk';

try {
  const projects = await todoist.projects.getProjects();
} catch (error) {
  if (error instanceof TodoistError) {
    if (error.status === 401 || error.status === 403) {
      // Invalid / revoked token
    } else if (error.status === 429) {
      // Rate limited: wait error.retryAfter seconds (when provided) before retrying
      console.warn(`Retry after ${error.retryAfter ?? '?'}s`);
    }
    console.error('Todoist API Error:', error.message, error.status, error.errorTag);
  } else {
    console.error('Unexpected error:', error);
  }
}
```

`error.message` includes the argument that Todoist rejected and why, when the API says so: `Todoist API error (400): Invalid argument value (file_attachment: file_url contains disallowed URL)`. The text can change, so use `status` and `errorTag` in code.

### Rate Limits

When Todoist rate-limits a request, the SDK throws a `TodoistError` with `status` 429 and, when the API provides it, `retryAfter` in seconds. It does not retry for you:

```typescript
const withRetry = async <T>(call: () => Promise<T>, maxRetries = 3): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const rateLimited = error instanceof TodoistError && error.status === 429;
      if (!rateLimited || attempt >= maxRetries) throw error;
      const seconds = error.retryAfter ?? 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    }
  }
};

const tasks = await withRetry(() => todoist.tasks.getTasks());
```

- Todoist only publishes request rates for its `/sync` endpoint, used by the `sync` methods: 1000 partial and 100 full syncs per user every 15 minutes. It gives no number for the endpoints of the other methods, so handle 429 instead of counting requests.
- List methods such as `getTasks` make one request for every 200 results. Pass `limit` when you do not need them all. If one page fails, the whole call throws; to keep the pages you already have, use the `*Page` methods.
- Other limits: 1 MiB per request body and 15 seconds of processing per request. For uploads, the size depends on the user's plan and the processing limit is 5 minutes.

See [Request limits](https://developer.todoist.com/api/v1/request-limits.md) in the Todoist documentation for the current values.

## API Reference

### Todoist Class

The main class for interacting with the Todoist API.

#### Constructor

```typescript
new Todoist({ apiKey: string });
```

#### Methods

##### User

- `getUser(): Promise<User>`
- `getProductivityStats(): Promise<ProductivityStats>`

##### Projects

- `getProjects(request?: { limit? }): Promise<Project[]>`
- `getProjectsPage(request?: { cursor?, limit? }): Promise<Paginated<Project>>`
- `getProjectById(projectId: string): Promise<Project>`
- `getArchivedProjects(request?: { limit? }): Promise<Project[]>`
- `getArchivedProjectsPage(request?: { cursor?, limit? }): Promise<Paginated<Project>>`
- `searchProjects(request: { query, limit? }): Promise<Project[]>`
- `searchProjectsPage(request: { query, cursor?, limit? }): Promise<Paginated<Project>>`
- `getProjectColaborators(request: { projectId, publicKey?, limit? }): Promise<ProjectColaborator[]>`
- `getProjectColaboratorsPage(request: { projectId, publicKey?, cursor?, limit? }): Promise<Paginated<ProjectColaborator>>`
- `getProjectPermissions(): Promise<ProjectPermissions>`
- `createProject(request: CreateProjectRequest): Promise<Project>`
- `updateProject(request: UpdateProjectRequest): Promise<Project>`
- `archiveProject(projectId: string): Promise<Project>`
- `unarchiveProject(projectId: string): Promise<Project>`
- `deleteProject(projectId: string): Promise<void>`

##### Sections

- `getSections(request?: { projectId?, limit? }): Promise<Section[]>`
- `getSectionsPage(request?: { projectId?, cursor?, limit? }): Promise<Paginated<Section>>`
- `getArchivedSections(request: { projectId, limit? }): Promise<Section[]>`
- `getArchivedSectionsPage(request: { projectId, cursor?, limit? }): Promise<Paginated<Section>>`
- `searchSections(request: { query, projectId?, limit? }): Promise<Section[]>`
- `searchSectionsPage(request: { query, projectId?, cursor?, limit? }): Promise<Paginated<Section>>`
- `createSection(request: CreateSectionRequest): Promise<Section>`
- `getSectionById(sectionId: string): Promise<Section>`
- `updateSection(request: UpdateSectionRequest): Promise<Section>`
- `archiveSection(sectionId: string): Promise<Section>`
- `unarchiveSection(sectionId: string): Promise<Section>`
- `deleteSection(sectionId: string): Promise<void>`

##### Labels

- `getLabels(request?: { limit? }): Promise<Label[]>`
- `getLabelsPage(request?: { cursor?, limit? }): Promise<Paginated<Label>>`
- `searchLabels(request: { query, limit? }): Promise<Label[]>`
- `searchLabelsPage(request: { query, cursor?, limit? }): Promise<Paginated<Label>>`
- `getLabelById(labelId: string): Promise<Label>`
- `createLabel(request: CreateLabelRequest): Promise<Label>`
- `updateLabel(request: UpdateLabelRequest): Promise<Label>`
- `deleteLabel(labelId: string): Promise<void>`
- `getSharedLabels(request?: { omitPersonal?, limit? }): Promise<string[]>`
- `getSharedLabelsPage(request?: { omitPersonal?, cursor?, limit? }): Promise<Paginated<string>>`
- `renameSharedLabel(request: { name, newName }): Promise<void>`
- `removeSharedLabel(name: string): Promise<void>`

##### Filters

- `getFilters(): Promise<Filter[]>`
- `createFilter(request: CreateFilterRequest): Promise<Filter>`
- `updateFilter(request: UpdateFilterRequest): Promise<Filter>`
- `deleteFilter(filterId: string): Promise<void>`

##### Comments

- `getComments(request: { taskId | projectId, limit? }): Promise<Comment[]>`
- `getCommentsPage(request: { taskId | projectId, cursor?, limit? }): Promise<Paginated<Comment>>`
- `getCommentById(commentId: string): Promise<Comment>`
- `createComment(request: CreateCommentRequest): Promise<Comment>`
- `updateComment(request: UpdateCommentRequest): Promise<Comment>`
- `deleteComment(commentId: string): Promise<void>`

##### Tasks

- `getTasks(request?: GetTasksRequest): Promise<Task[]>`
- `getTasksPage(request?: GetTasksPageRequest): Promise<Paginated<Task>>`
- `createTask(request: CreateTaskRequest): Promise<Task>`
- `getTaskById(taskId: string): Promise<Task>`
- `getCompletedTasks(request: GetCompletedTasksRequest): Promise<CompletedTask[]>`
- `getCompletedTasksPage(request: GetCompletedTasksPageRequest): Promise<Paginated<CompletedTask>>`
- `getTasksByFilter(request: GetTasksByFilterRequest): Promise<Task[]>`
- `getTasksByFilterPage(request: GetTasksByFilterPageRequest): Promise<Paginated<Task>>`
- `quickAddTask(request: QuickAddTaskRequest): Promise<Task>`
- `reopenTask(taskId: string): Promise<void>`
- `closeTask(taskId: string): Promise<void>`
- `moveTask(request: MoveTaskRequest): Promise<void>`
- `updateTask(request: UpdateTaskRequest): Promise<Task>`
- `deleteTask(taskId: string): Promise<void>`

##### Reminders

- `getReminders(request?: { taskId?, limit? }): Promise<Reminder[]>`
- `getRemindersPage(request?: { taskId?, cursor?, limit? }): Promise<Paginated<Reminder>>`
- `getReminderById(reminderId: string): Promise<Reminder>`
- `createReminder(request: CreateReminderRequest): Promise<Reminder>`
- `updateReminder(request: UpdateReminderRequest): Promise<Reminder>`
- `deleteReminder(reminderId: string): Promise<void>`

##### Uploads

- `uploadFile(request: UploadFileRequest): Promise<Upload>`
- `deleteUpload(fileUrl: string): Promise<void>`

##### Activities

- `getActivities(request?: GetActivitiesRequest): Promise<ActivityEvent[]>`
- `getActivitiesPage(request?: GetActivitiesPageRequest): Promise<Paginated<ActivityEvent>>`

##### Workspaces

- `getWorkspaces(): Promise<WorkspaceSummary[]>`
- `getWorkspaceById(workspaceId: string): Promise<Workspace>`

##### Folders

- `getFolders(request: { workspaceId, limit? }): Promise<Folder[]>`
- `getFoldersPage(request: { workspaceId, cursor?, limit? }): Promise<Paginated<Folder>>`
- `getFolderById(folderId: string): Promise<Folder>`
- `createFolder(request: CreateFolderRequest): Promise<Folder>`
- `updateFolder(request: UpdateFolderRequest): Promise<Folder>`
- `deleteFolder(folderId: string): Promise<void>`

##### Sync

- `read(request: SyncReadRequest): Promise<SyncReadResult>`
- `write(commands: SyncCommand[]): Promise<SyncWriteResult>`

##### Helpers

- `attachFile(request: AttachFileRequest): Promise<Comment>`
- `createTaskTree(request: CreateTaskTreeRequest): Promise<CreateTaskTreeResult>`
- `exportProject(request: { projectId, includeComments? }): Promise<ExportedProject>`
- `getAttachments(request: { taskId } | { sectionId } | { projectId }): Promise<CommentAttachment[]>`
- `downloadAttachment(attachment: { fileUrl }): Promise<Blob>`

## TypeScript Support

This SDK is written in TypeScript and includes comprehensive type definitions:

```typescript
import {
  Todoist,
  TodoistError,
  type Task,
  type Due,
  type Deadline,
  type Duration,
  type Project,
  type Section,
  type Label,
  type Filter,
  type Workspace,
  type WorkspaceSummary,
  type Folder,
  type Comment,
  type User,
  type ProductivityStats,
  type Paginated,
  type SyncCommand,
  type CompletedTask,
  type GetTasksRequest,
  type GetTasksByFilterRequest,
  type GetTasksByFilterPageRequest,
  type CreateTaskRequest,
  type UpdateTaskRequest,
  // ...and every other request type
} from 'todoist-nodejs-sdk';
```

## Environment Variables

For security, store your API token in environment variables:

```bash
# .env file
TODOIST_API_KEY=your-api-token-here
```

```typescript
import { Todoist } from 'todoist-nodejs-sdk';

const todoist = new Todoist({
  apiKey: process.env.TODOIST_API_KEY!,
});
```

## Using this SDK with AI coding agents

The npm package ships an [`llms.txt`](llms.txt) with the whole public API and its caveats in one short file. Point your agent to `node_modules/todoist-nodejs-sdk/llms.txt`.

To let an assistant manage your tasks directly, use the official [Todoist MCP server](https://developer.todoist.com/api/v1/#tag/Todoist-MCP) instead.

## Contributing

Conventions, repository layout and commands are in [AGENTS.md](AGENTS.md), for both people and coding agents. Pull requests target `develop`.

We welcome contributions! Here's how you can help:

### 🐛 Bug Reports

Found a bug? Please create an issue with:

- Clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- Environment details (Node.js version, etc.)

### 🚀 Feature Requests

Have an idea? We'd love to hear it! Please create an issue with:

- Clear description of the feature
- Use cases and examples
- Any implementation ideas

### 💻 Code Contributions

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes**:
   - Follow the existing code style
   - Add tests for new functionality
   - Update documentation as needed
4. **Commit your changes**: `git commit -m 'Add amazing feature'`
5. **Push to the branch**: `git push origin feature/amazing-feature`
6. **Open a Pull Request**

### 📝 Development Setup

```bash
# Clone the repository
git clone https://github.com/mds2000/todoist-nodejs-sdk.git
cd todoist-nodejs-sdk

# Install dependencies
npm install

# Build the project
npm run build
```

### 🧪 Testing

```bash
# Type-check
npm run lint

# Formatting
npm run format:check

# Compare the SDK with the live Todoist OpenAPI spec
npm run api:drift

# Unit tests
npm test

# End-to-end tests against the real Todoist API (see below)
npm run test:e2e

# Build the project
npm run build
```

#### End-to-end tests

`npm run test:e2e` checks every method against the real API, to find changes in Todoist that the unit tests cannot see. To run one resource, add its name: `npm run test:e2e -- projects`.

**Use a separate Todoist account for them, never your own.** They need Node.js 20.12 or later, and:

1. A workspace named `Test team` in that account.
2. A `.env` file with the token and the user ID of that account. Without the ID, the command stops and prints it.

```bash
TODOIST_API_KEY=token-of-the-test-account
TODOIST_E2E_USER_ID=user-id-of-the-test-account
```

If the account is not the expected one, nothing is created. Everything that the tests create has a name that starts with `sdk-e2e-`, and is deleted at the end, or in the next run if one is interrupted. Do not run them twice at the same time. Tests of features that the plan of the account does not include are skipped.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

**Matías da Silva** - [GitHub](https://github.com/mds2000)

## Support

- 📖 [Documentation](https://github.com/mds2000/todoist-nodejs-sdk#readme)
- 🐛 [Report Issues](https://github.com/mds2000/todoist-nodejs-sdk/issues)

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a list of changes and version history.

---

⭐ **Star this repository** if you find it helpful!
