---
'todoist-nodejs-sdk': patch
---

Escape IDs in request URLs, so an ID with characters such as `/` or `?` can no longer change which endpoint is called. An ID that cannot be used in a URL (`.`, `..` or malformed text) now throws a `TodoistError` before any request.
