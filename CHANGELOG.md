# todoist-nodejs-sdk

## 0.5.0

### Minor Changes

- 76f2e85: Add the `helpers` namespace, for common jobs that need several requests. The first one is `helpers.attachFile`, which uploads a file and adds it to a task or a project as a comment.
- 5655c81: Add `helpers.getAttachments`, which lists the files attached to the comments of a task, a section or a project, and `helpers.downloadAttachment`, which returns the contents of one of them.
- 2ddab86: Add `helpers.createTaskTree`, which creates tasks with nested subtasks from one object.
- 11b9c8f: Add `helpers.exportProject`, which returns a project as one object: its sections, its tasks as a tree and, optionally, its comments.

### Patch Changes

- 76f2e85: Document that `uploads.deleteUpload` also makes the file unavailable in the comments that have it attached.
- 2ddab86: `tempIdMapping` in the result of `sync.write` no longer includes commands that failed. Todoist sends an ID for them too, but nothing was created.

## 0.4.0

### Minor Changes

- 037c08a: The message of `TodoistError` now includes the argument that Todoist rejected and why, when the API says so.
- e2e821b: Add the `filters` namespace, to manage saved filters: `getFilters`, `createFilter`, `updateFilter` and `deleteFilter`.
- 238ac72: Add `workspaceId` to `createProject`, to create a project in a workspace, and `folderId` to `updateProject`, to move a workspace project into a folder or out of it (`null`).
- b6b127f: Add the `sync` namespace, for the `/sync` endpoint. `sync.read` returns several kinds of data in one request, and then only what changed since the last one. `sync.write` sends up to 100 changes in one request, including saved filters.
- ba2735c: Add the `workspaces` namespace, to read the workspaces of the user (`getWorkspaces`, `getWorkspaceById`), and the `folders` namespace, to manage their folders (`getFolders`, `getFoldersPage`, `getFolderById`, `createFolder`, `updateFolder`, `deleteFolder`).

### Patch Changes

- d779e02: Document three behaviours of Todoist: it ignores `duration` in `createTask` and `updateTask`, without an error, when the user's plan does not include durations; `getSectionById` and `getCommentById` still return what was deleted, with `isDeleted: true`; and `unarchiveProject` returns a sub-project without its parent.

## 0.3.0

### Minor Changes

- d7bb02e: Add the `activities` namespace, with `getActivities` and `getActivitiesPage`, to read the activity log: what happened to projects, sections, tasks and comments, with filters by object, event, project, task, user, workspace and date.
- 6e14213: Fix `projects.getProjectColaborators`, which returned only the first page. It now returns every collaborator, or at most `limit`. As in the other list methods, `limit` must be a positive integer.

  Add `projects.getProjectColaboratorsPage` for manual pagination.

- dfc4f2e: Add `user.getProductivityStats`, with completed task counts by day and week, karma, goals and streaks.
- 8481d16: Add `projects.searchProjects`, `sections.searchSections` and `labels.searchLabels`, to find projects, sections and labels by name, and `searchProjectsPage`, `searchSectionsPage` and `searchLabelsPage` for manual pagination.
- 7eaf658: Add `labels.getSharedLabels` (and `getSharedLabelsPage`), `labels.renameSharedLabel` and `labels.removeSharedLabel`, to list, rename and remove the shared labels of active tasks.
- d59ef7c: Add `deadlineDate` to `createTask` and `updateTask`, to set the deadline of a task. In `updateTask`, `null` removes it.
- 06156e1: Add the `uploads` namespace: `uploadFile` uploads a file, ready to be the `attachment` of a comment, and `deleteUpload` deletes it.

### Patch Changes

- 8e7eaba: Add the missing MIT `LICENSE` file, now included in the npm package.
- ff92818: Empty filters now throw. They were ignored before, so the method returned everything in the account.

  - An empty ID or label (`''` or `null`) in `getTasks`, `getTasksByFilter`, `getCompletedTasks`, `getSections`, `getReminders` and their `Page` variants throws a `TodoistError` before the request. `undefined` still means "no filter".
  - `getTasks({ ids: [] })` and `getTasksPage({ ids: [] })` return an empty result without calling the API. A list with an empty ID throws.
  - `moveTask` throws when no destination is given.

- 679fd97: Escape IDs in request URLs, so an ID with characters such as `/` or `?` can no longer change which endpoint is called. An ID that cannot be used in a URL (`.`, `..` or malformed text) now throws a `TodoistError` before any request.
- e3ad00a: Improve the JSDoc of the whole public API, shown in the editor: examples, the errors that each method throws, how to paginate, and descriptions of the fields that are not obvious.
- 9b60645: Fix the declared type of `getProjectPermissions`: `actions` is now `string[]`, and `name` accepts every role in the API spec and unknown ones. The declared type changes; the returned value does not.

## 0.2.0

### Minor Changes

- 170b6c7: Add the `comments` namespace for task and project comments: `getComments`, `getCommentsPage`, `getCommentById`, `createComment`, `updateComment` and `deleteComment`.
- 0868ac5: Fix requests that lost data, and completed tasks.

  - `projects.createProject` applies `parentId`, `isFavorite` and `viewStyle`, which were sent with the wrong names. It throws a `TodoistError` when `name` is missing.
  - `projects.updateProject` and `tasks.updateTask` send `false` and empty values, so you can remove a favorite, expand a project or clear a description. `sections.createSection` sends `order: 0`.
  - `tasks.updateTask` accepts `null` in `assigneeId`, `duration` and `durationUnit` to clear them.
  - `tasks.getCompletedTasks` fills in `taskId` and returns every page, or at most `limit` tasks. Before, it returned only the first page.
  - `tasks.getCompletedTasks` throws a `TodoistError` when `since` or `until` is missing, instead of sending a request that the API rejects.
  - New `tasks.getCompletedTasksPage` for manual pagination.

- aebc5cb: Add `labels.getLabelById`, `labels.createLabel`, `labels.updateLabel` and `labels.deleteLabel`.
- 06fd01b: Add `projects.archiveProject`, `projects.unarchiveProject` and `projects.deleteProject`. Deleting a project also deletes its sections and tasks.
- 1800dcb: Add the `reminders` namespace: `getReminders`, `getRemindersPage`, `getReminderById`, `createReminder`, `updateReminder` and `deleteReminder`.
- 71f7959: Add `sections.archiveSection`, `sections.unarchiveSection`, `sections.getArchivedSections` and `sections.getArchivedSectionsPage`.
- 38f397d: Add `user.getUser` to get the authenticated user, for example to check a token or to read your own user ID. The result leaves out the credentials that the API sends.

### Patch Changes

- 615b5e8: Ship `llms.txt` in the npm package, a short reference of the public API for AI coding agents, and add JSDoc to the methods that lacked it. No behaviour changes.
- 3b4b824: Update the README link to get your Todoist API token, and document rate limits.

## 0.1.0

### Minor Changes

- 97564f7: Align the SDK with Todoist API v1 and add what's needed to read the "Today" view: `tasks.getTasksByFilter({ query: 'today | overdue' })`.

  Existing calls from 0.0.12 keep their signatures and return types.

  **New**

  - `tasks.getTasksByFilter({ query, lang?, projectId?, sectionId?, parentId?, limit? })` returns `Task[]` with every matching task.
  - `labels` namespace: `labels.getLabels({ limit? })` returns `Label[]`.
  - `*Page` methods for manual cursor pagination, returning `{ results, nextCursor }` (`Paginated<T>`): `tasks.getTasksPage`, `tasks.getTasksByFilterPage`, `projects.getProjectsPage`, `projects.getArchivedProjectsPage`, `sections.getSectionsPage`, `labels.getLabelsPage`.
  - `TodoistError` exposes `status`, `retryAfter` (from `Retry-After` or `error_extra.retry_after`), `errorTag` and `errorCode`.
  - Every public type is exported from the package entry (`Task`, `Project`, `Section`, `Label`, `Due`, `Deadline`, `Duration`, `Paginated<T>`, request types, `TodoistError`, …). 0.0.12 only exported `Todoist`.
  - `Task`, `Project` and `Section` follow the v1 schema, with new fields such as `checked`, `deadline`, `orderKey`, `addedAt` and `responsibleUid`.

  **Fixes**

  - `projects.getProjects`, `projects.getArchivedProjects` and `sections.getSections` returned only the first page (50 items). They now return every result. `limit` still means "at most N results" and can now exceed 200.
  - `tasks.getTasks` sends snake_case query params (`project_id`, …), so the filters are applied; before, the API ignored them. `ids` is sent comma-separated, and calling it without filters is allowed.
  - `tasks.getTasks` returns a mapped `Task[]`, as its type always declared. Before, it returned the raw `{ results, next_cursor }` response.
  - `getSections` maps the same fields as the other section methods.

  **Behaviour changes to check when upgrading**

  - `tasks.getTasks`: code that read the raw `.results` / `.next_cursor` from the 0.0.12 response must use the returned array, or `tasks.getTasksPage` to paginate.
  - Nullable fields (`parentId`, `sectionId`, `due`, …) are `null` instead of `undefined`, as the API returns them.
  - Errors are no longer wrapped in a generic "Error calling Todoist API". The message is `Todoist API error (<status>): <reason>` and `cause` is the API error body. The API token is redacted from messages and causes.
  - `Project.childOrder`, `Project.defaultOrder` and `Section.sectionOrder` are deprecated. API v1 doesn't return them, so they were already `undefined`. Use `orderKey` / `defaultOrderKey`.

### Patch Changes

- 1c9c4c8: getSectionById
- a385ea0: createTask, getTaskById, getCompletedTasks, getTasksByFilter, quickAddTask, reopenTask, closeTask, moveTask, updateTask, deleteTask
- f0e9290: updateSection, deleteSection
- d45abbb: unit tests

## 0.0.12

### Patch Changes

- 7254c8a: getSections
- 7254c8a: README guide
- 7254c8a: createSection

## 0.0.11

### Patch Changes

- ca55edf: updateProject
- ca55edf: createProject
- ded0e03: getProjectById
- ca55edf: getProjectColaborators
- ca55edf: getProjectPermissions

## 0.0.10

### Patch Changes

- fc205d6: fix release

## 0.0.9

### Patch Changes

- c0c7958: fix release

## 0.0.8

### Patch Changes

- 3e75c88: fix release

## 0.0.7

### Patch Changes

- e68b31c: fix release

## 0.0.6

### Patch Changes

- 8056966: fix release

## 0.0.5

### Patch Changes

- 75d9274: fix gh actions permissions
- 971d491: fix publish workflow

## 0.0.4

### Patch Changes

- 2200417: publish update

## 0.0.3

### Patch Changes

- 4a4c0c1: projects.getAllProjects and tasks.getTasks

## 0.0.2

### Patch Changes

- 240b728: First version
