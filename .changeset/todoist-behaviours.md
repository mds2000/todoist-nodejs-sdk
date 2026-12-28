---
'todoist-nodejs-sdk': patch
---

Document two behaviours of Todoist: it ignores `duration` in `createTask` and `updateTask`, without an error, when the user's plan does not include durations; and `getSectionById` and `getCommentById` still return what was deleted, with `isDeleted: true`.
