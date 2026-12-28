# todoist-nodejs-sdk

Unofficial TypeScript SDK for the Todoist API v1, published to npm. It has no runtime dependencies: keep it that way.

## Commands

| Command             | What it does                                              |
| ------------------- | --------------------------------------------------------- |
| `npm ci`            | Install dependencies                                      |
| `npm run lint`      | Type-check (`tsc`)                                        |
| `npm test`          | Unit tests; one file: `npx jest tests/tasks.spec.ts`      |
| `npm run test:e2e`  | End-to-end tests against the real API. Only people run it |
| `npm run build`     | Build CJS, ESM and `.d.ts` into `dist/`                   |
| `npm run format`    | Format with Prettier                                      |
| `npm run api:drift` | Compare the live OpenAPI spec with `api-coverage.json`    |
| `npm run api:types` | Regenerate `generated/todoist-api.ts` from the live spec  |

`lint`, `test` and `build` are independent, so they can run at the same time.

## Layout

- `index.ts`: `Todoist` class and public exports.
- `http.ts`: authenticated transport, file downloads, error handling and token redaction. Internal.
- `resources/<resource>.ts`: SDK methods, one factory per resource.
- `resources/helpers.ts`: methods that make several requests, in `todoist.helpers`. They only use the public methods of the other resources (except `downloadAttachment`, which uses `http.downloadFile`), and their JSDoc says how many requests they make.
- `types/<resource>.ts`: public types. Everything exported from `types/` is public API.
- `mappers/<resource>.ts`: raw API response to public type.
- `raw.ts`: aliases for the raw API types. Internal.
- `pagination.ts`: `collectAllPages`.
- `project-export.ts`: builds the result of `helpers.exportProject`. Internal.
- `task-tree.ts`: the tree of `helpers.createTaskTree` as a list, and its tasks as sync commands. Internal.
- `validation.ts`: `validateFilters`, for the optional filters of list methods, and `validateQuery`. Internal.
- `generated/todoist-api.ts`: generated and about 18,000 lines. Never edit it; search it by `operationId` or schema name instead of reading it whole.
- `e2e/<resource>.e2e.ts`: end-to-end tests, one file per resource. `account.ts` checks that the token is from the test account and deletes what the tests create.
- `api-coverage.json`: every API operation, either `supported` (SDK method), `tracked` (issue number) or `notPlanned`. `outsideSpec` has the SDK methods whose endpoint is not in the OpenAPI spec.

## Conventions

- Public API in camelCase, wire format in snake_case. Never pass a request object straight through as the body.
- Omit only `undefined` from requests. `false`, `0`, `''` and `null` can be valid values, so do not filter by truthiness. Undefined fields disappear when the body is serialized, so list them directly.
- Add `satisfies BodyKeys<'operation_id'>` (from `raw.ts`) to request bodies: `tsc` then rejects keys the API does not accept.
- A paginated list has two methods: `getX` returns every page as an array (`limit` caps the total) and `getXPage` returns `{ results, nextCursor }`.
- Validate required arguments before the request and throw `TodoistError`: `<arg> is required to <method>`.
- Wrap every ID in a request path with `pathId` (from `http.ts`): `${resources.tasks}/${pathId(taskId)}`. It escapes the ID and rejects `.` and `..`. Add the method to the table in `tests/path-ids.spec.ts`.
- Type responses: `http.callTodoistApi<RawTask>(...)`, or `JsonResponse<'operation_id'>` from `raw.ts`. Avoid `any`.
- The API token must never appear in errors, logs or mapped objects.
- Public methods and non-obvious fields have JSDoc: it is what users see in their editor. See "JSDoc" below.
- Do not break the public API. `tests/compat.spec.ts` pins the 0.0.12 contract: if it needs a change, stop and ask.

## JSDoc

Write it in this order, and only what the name and the type do not say. Take facts from the generated types or the Todoist documentation, and leave out what neither states.

- Description: what the method returns or changes, and its side effects. A method that deletes says what else is deleted.
- `getX` mentions `getXPage`. `getXPage` says that `nextCursor` goes back as `cursor` with the same filters until it is `null`, and that `limit` is the page size (50 by default, 200 at most).
- `@param`: only for a plain parameter whose name is not enough.
- `@throws {TodoistError}`: the errors that a caller of this method should handle, such as missing arguments, 404 and plan limits. First the ones without `status` (thrown before the request), then the ones with `status`. The errors that every method shares (401, 429 and network) are in the JSDoc of `TodoistError`: do not repeat them.
- `@example`: for methods that take a request object with more than one meaningful field. It is short, uses a `todoist` constant and compiles against the public types. Do not write ` @` or ` {@` inside its strings: editors read them as a new tag.
- Fields in `types/`: units, format, default, valid range and what `null` means. A field whose name says it all has no comment.

## Workflow

- Branch from `develop` and open pull requests against `develop`. `main` is only for releases, and pushing to it publishes to npm.
- Every change that users can notice needs a file in `.changeset/` (`minor` for features, `patch` for fixes). Never edit `CHANGELOG.md` or the version by hand.
- Before opening a pull request, run `lint`, `test`, `build` and `format:check`.
- Tests in `tests/` mock `fetch` and never call the real API. Only the ones in `e2e/` do. Never read `.env`: it holds a personal token.
- Agents do not run `npm run test:e2e`: ask the user to run it, always before a release. Every SDK method needs a call in `e2e/<resource>.e2e.ts` (`tests/e2e-coverage.spec.ts` checks it). Start the name of everything they create with `tag`, and use at most one personal project per file: free plans allow 5.

## Todoist documentation

- Index in Markdown: https://developer.todoist.com/llms.txt
- OpenAPI: https://developer.todoist.com/openapi.json (1.6 MB: prefer the generated types)
- `/sync` is documented in the guide but is not in the OpenAPI spec. Its raw types are written by hand in `raw.ts`, and its commands in `types/sync.ts`.
