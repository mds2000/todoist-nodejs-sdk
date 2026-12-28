---
name: add-endpoint
description: Add support for a Todoist API endpoint to this SDK, from the OpenAPI spec to types, mapper, method, tests, docs and changeset. Use when implementing a "feat(<resource>)" issue, or when asked to support, wrap or expose a Todoist endpoint or resource.
argument-hint: '[issue number or endpoint]'
---

# Add an endpoint

Follow the conventions in `AGENTS.md`. Copy the style of `resources/sections.ts`, the simplest complete resource.

1. **Scope.** If there is an issue, read it with `gh issue view <number>`. If it depends on an open issue, say so before starting.
2. **Read the contract.** Find the operation by `operationId` in `generated/todoist-api.ts`: `grep -n -A40 '^    <operationId>: {' generated/todoist-api.ts`. Check parameters, body, response and status code. The spec wins over the issue; report any difference. If the operation is missing, run `npm run api:types`.
3. **Types** in `types/<resource>.ts`. Describe the fields that are not obvious: units, format, default, range and what `null` means. For a new resource, export the file from `types/index.ts`.
4. **Mapper** in `mappers/<resource>.ts`, with the raw type from `raw.ts`.
5. **Methods** in `resources/<resource>.ts`, with JSDoc that follows the "JSDoc" section of `AGENTS.md`: `@throws`, an `@example` that compiles, and the pagination text in `getXPage`. Wrap every ID in the path with `pathId` (from `http.ts`). For a new resource, create `create<Resource>Resource` and register it in `index.ts`.
6. **Tests** in `tests/<resource>.spec.ts`, with a fixture in `tests/helpers.ts`. If the path has an ID, add the method to `tests/path-ids.spec.ts`. Also call it in `e2e/<resource>.e2e.ts`, but do not run those tests: they use the real API, so ask the user to run them.
7. **Coverage.** In `api-coverage.json`, move the operations to `supported`. `tests/coverage.spec.ts` checks it.
8. **Docs.** Update the examples and API reference in `README.md`, and `llms.txt`.
9. **Changeset.** Create `.changeset/<short-name>.md`:

   ```md
   ---
   'todoist-nodejs-sdk': minor
   ---

   Add `labels.createLabel`.
   ```

10. **Verify.** Run `npm run lint`, `npm test`, `npm run build` and `npm run format:check`. Report anything that fails or was skipped.

Do not add endpoints that were not requested. Report unrelated bugs instead of fixing them here.
