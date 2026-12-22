# todoist-nodejs-sdk

Unofficial TypeScript SDK for the Todoist API v1, published to npm. It has no runtime dependencies: keep it that way.

## Commands

| Command             | What it does                                             |
| ------------------- | -------------------------------------------------------- |
| `npm ci`            | Install dependencies                                     |
| `npm run lint`      | Type-check (`tsc`)                                       |
| `npm test`          | Unit tests; one file: `npx jest tests/tasks.spec.ts`     |
| `npm run build`     | Build CJS, ESM and `.d.ts` into `dist/`                  |
| `npm run format`    | Format with Prettier                                     |
| `npm run api:drift` | Compare the live OpenAPI spec with `api-coverage.json`   |
| `npm run api:types` | Regenerate `generated/todoist-api.ts` from the live spec |

`lint`, `test` and `build` are independent, so they can run at the same time.

## Layout

- `index.ts`: `Todoist` class and public exports.
- `http.ts`: authenticated transport, error handling and token redaction. Internal.
- `resources/<resource>.ts`: SDK methods, one factory per resource.
- `types/<resource>.ts`: public types. Everything exported from `types/` is public API.
- `mappers/<resource>.ts`: raw API response to public type.
- `raw.ts`: aliases for the raw API types. Internal.
- `pagination.ts`: `collectAllPages`.
- `validation.ts`: `validateFilters`, for the optional filters of list methods, and `validateQuery`. Internal.
- `generated/todoist-api.ts`: generated and about 18,000 lines. Never edit it; search it by `operationId` or schema name instead of reading it whole.
- `api-coverage.json`: every API operation, either `supported` (SDK method), `tracked` (issue number) or `notPlanned`.

## Conventions

- Public API in camelCase, wire format in snake_case. Never pass a request object straight through as the body.
- Omit only `undefined` from requests. `false`, `0`, `''` and `null` can be valid values, so do not filter by truthiness. Undefined fields disappear when the body is serialized, so list them directly.
- Add `satisfies BodyKeys<'operation_id'>` (from `raw.ts`) to request bodies: `tsc` then rejects keys the API does not accept.
- A paginated list has two methods: `getX` returns every page as an array (`limit` caps the total) and `getXPage` returns `{ results, nextCursor }`.
- Validate required arguments before the request and throw `TodoistError`: `<arg> is required to <method>`.
- Wrap every ID in a request path with `pathId` (from `http.ts`): `${resources.tasks}/${pathId(taskId)}`. It escapes the ID and rejects `.` and `..`. Add the method to the table in `tests/path-ids.spec.ts`.
- Type responses: `http.callTodoistApi<RawTask>(...)`, or `JsonResponse<'operation_id'>` from `raw.ts`. Avoid `any`.
- The API token must never appear in errors, logs or mapped objects.
- Public methods and non-obvious fields have JSDoc: it is what users see in their editor.
- Do not break the public API. `tests/compat.spec.ts` pins the 0.0.12 contract: if it needs a change, stop and ask.

## Workflow

- Branch from `develop` and open pull requests against `develop`. `main` is only for releases, and pushing to it publishes to npm.
- Every change that users can notice needs a file in `.changeset/` (`minor` for features, `patch` for fixes). Never edit `CHANGELOG.md` or the version by hand.
- Before opening a pull request, run `lint`, `test`, `build` and `format:check`.
- Tests mock `fetch`. Never call the real API from tests, and never read `.env`: it holds a personal token.

## Todoist documentation

- Index in Markdown: https://developer.todoist.com/llms.txt
- OpenAPI: https://developer.todoist.com/openapi.json (1.6 MB: prefer the generated types)
- `/sync` is documented in the guide but is not in the OpenAPI spec.
