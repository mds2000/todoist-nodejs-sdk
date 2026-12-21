---
'todoist-nodejs-sdk': minor
---

Fix requests that lost data, and completed tasks.

- `projects.createProject` applies `parentId`, `isFavorite` and `viewStyle`, which were sent with the wrong names. It throws a `TodoistError` when `name` is missing.
- `projects.updateProject` and `tasks.updateTask` send `false` and empty values, so you can remove a favorite, expand a project or clear a description. `sections.createSection` sends `order: 0`.
- `tasks.updateTask` accepts `null` in `assigneeId`, `duration` and `durationUnit` to clear them.
- `tasks.getCompletedTasks` fills in `taskId` and returns every page, or at most `limit` tasks. Before, it returned only the first page.
- `tasks.getCompletedTasks` throws a `TodoistError` when `since` or `until` is missing, instead of sending a request that the API rejects.
- New `tasks.getCompletedTasksPage` for manual pagination.
