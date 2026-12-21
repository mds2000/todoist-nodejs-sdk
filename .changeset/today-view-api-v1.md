---
'todoist-nodejs-sdk': minor
---

Align the SDK with Todoist API v1 and add what's needed to read the "Today" view (`getAllTasksByFilter({ query: 'today | overdue' })`).

**New**

- `tasks.getAllTasksByFilter({ query, lang? })`, `tasks.getAllTasks()`, `projects.getAllProjects()`, `projects.getAllArchivedProjects()`, `sections.getAllSections()`: walk every cursor page and return a plain array.
- `labels` namespace: `labels.getLabels({ cursor?, limit? })` and `labels.getAllLabels()`.
- Cursor pagination (`cursor`, `limit`) on `tasks.getTasks`, `tasks.getTasksByFilter`, `projects.getProjects`, `projects.getArchivedProjects`, `sections.getSections`.
- `tasks.getTasksByFilter` also accepts `projectId`, `sectionId` and `parentId` (supported by the v1 endpoint).
- `TodoistError` now exposes `status`, `retryAfter` (from `Retry-After` or `error_extra.retry_after`), `errorTag` and `errorCode`.
- Every public type is exported from the package entry (`Task`, `Project`, `Section`, `Label`, `Due`, `Deadline`, `Duration`, `Paginated<T>`, request types, `TodoistError`, …).

**Breaking changes**

- `tasks.getTasks`, `tasks.getTasksByFilter`, `projects.getProjects`, `projects.getArchivedProjects` and `sections.getSections` now return `{ results, nextCursor }` (`Paginated<T>`) instead of an array. Use the matching `getAll*` method to get an array.
- `tasks.getTasksByFilter` takes `query` instead of `filter` (the old param made the API reject the request).
- `tasks.getTasks` no longer requires a filter, sends snake_case params (`project_id`, …) and sends `ids` comma-separated.
- `Task` follows the v1 schema. Removed: `url`, `commentCount`, `isCompleted`, `createdAt`, `creatorId`, `assigneeId`, `assignerId`, `order`, `due.datetime`. Added: `userId`, `addedByUid`, `assignedByUid`, `responsibleUid`, `deadline`, `isCollapsed`, `checked`, `isDeleted`, `addedAt`, `completedAt`, `completedByUid`, `updatedAt`, `childOrder`, `orderKey`, `dayOrder`, `completedCount`, `postponedCount`, `noteCount` (deprecated by the API), `due.lang`. Nullable fields are `null`, not `undefined`.
- `Project` follows the v1 schema: `childOrder`/`defaultOrder` replaced by `orderKey`/`defaultOrderKey`; added `icon`, `canComment` and optional workspace fields. Nullable fields are `null`.
- `Section` follows the v1 schema: `sectionOrder` replaced by `orderKey`; added `description`. `getSections` now returns the same shape as the other section methods.
- `tasks.reopenTask` returns `Promise<void>` (the endpoint responds `204 No Content`).
- Errors are no longer wrapped in a generic "Error calling Todoist API". The message is `Todoist API error (<status>): <reason>` and `cause` is the API error body. The API token is redacted from messages and causes.
- `GetAllTasksRequest` is deprecated in favour of `GetTasksRequest`.
