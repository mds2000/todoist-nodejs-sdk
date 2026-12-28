---
'todoist-nodejs-sdk': patch
---

`tempIdMapping` in the result of `sync.write` no longer includes commands that failed. Todoist sends an ID for them too, but nothing was created.
