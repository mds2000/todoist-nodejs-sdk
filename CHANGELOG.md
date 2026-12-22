# todoist-nodejs-sdk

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
