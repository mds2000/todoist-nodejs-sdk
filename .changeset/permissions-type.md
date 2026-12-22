---
'todoist-nodejs-sdk': patch
---

Fix the declared type of `getProjectPermissions`: `actions` is now `string[]`, and `name` accepts every role in the API spec and unknown ones. The declared type changes; the returned value does not.
