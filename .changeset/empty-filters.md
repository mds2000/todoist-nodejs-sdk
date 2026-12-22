---
'todoist-nodejs-sdk': patch
---

Empty filters now throw. They were ignored before, so the method returned everything in the account.

- An empty ID or label (`''` or `null`) in `getTasks`, `getTasksByFilter`, `getCompletedTasks`, `getSections`, `getReminders` and their `Page` variants throws a `TodoistError` before the request. `undefined` still means "no filter".
- `getTasks({ ids: [] })` and `getTasksPage({ ids: [] })` return an empty result without calling the API. A list with an empty ID throws.
- `moveTask` throws when no destination is given.
