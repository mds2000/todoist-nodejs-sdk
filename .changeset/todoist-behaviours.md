---
'todoist-nodejs-sdk': patch
---

Document three behaviours of Todoist: it ignores `duration` in `createTask` and `updateTask`, without an error, when the user's plan does not include durations; `getSectionById` and `getCommentById` still return what was deleted, with `isDeleted: true`; and `unarchiveProject` returns a sub-project without its parent.
