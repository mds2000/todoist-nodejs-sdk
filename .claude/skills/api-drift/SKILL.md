---
name: api-drift
description: Check whether the Todoist API has changed compared with this SDK, and propose issues for new, removed or changed endpoints. Use when asked if the SDK is up to date with the API, what is missing, or to refresh the generated API types.
---

# Check API drift

1. Run `npm run api:drift`. It exits with 1 when operations were added, removed or deprecated.
2. Run `npm run api:types` and review `git diff --stat generated/`. If it changed, look only at the operations and schemas behind `supported` entries of `api-coverage.json`, then run `npm run lint`: type errors point to mappers that no longer match.
3. Report, in this order:
   - changes that break existing SDK methods,
   - new optional fields or parameters on supported endpoints,
   - new endpoints, with a recommendation: support or `notPlanned`.
4. Check `gh issue list --state all --search '<endpoint>'` for duplicates and propose the issues, using `.github/ISSUE_TEMPLATE/endpoint.md`. Create them only after the user confirms.
5. Record the decisions in `api-coverage.json`: `tracked` with the issue number, or `notPlanned`.

`/sync` is not in the OpenAPI spec, so this check does not cover it (`outsideSpec` in `api-coverage.json`).
