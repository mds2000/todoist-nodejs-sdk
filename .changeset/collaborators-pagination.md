---
'todoist-nodejs-sdk': minor
---

Fix `projects.getProjectColaborators`, which returned only the first page. It now returns every collaborator, or at most `limit`. As in the other list methods, `limit` must be a positive integer.

Add `projects.getProjectColaboratorsPage` for manual pagination.
