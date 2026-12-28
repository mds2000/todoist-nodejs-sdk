---
'todoist-nodejs-sdk': minor
---

Add the `sync` namespace, for the `/sync` endpoint. `sync.read` returns several kinds of data in one request, and then only what changed since the last one. `sync.write` sends up to 100 changes in one request, including saved filters.
