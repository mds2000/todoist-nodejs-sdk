---
'todoist-nodejs-sdk': patch
---

Document that Todoist ignores `duration` in `createTask` and `updateTask`, without an error, when the user's plan does not include durations.
