---
'todoist-nodejs-sdk': minor
---

Align the SDK with Todoist API v1 and add what's needed to read the "Today" view: `tasks.getTasksByFilter({ query: 'today | overdue' })`.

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
