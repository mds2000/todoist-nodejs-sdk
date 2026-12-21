---
paths:
  - 'index.ts'
  - 'http.ts'
  - 'raw.ts'
  - 'pagination.ts'
  - '{resources,mappers,types}/**/*.ts'
---

# SDK source

- Map every request field by hand from camelCase to snake_case.
- Compare with `!== undefined` when building a body. Truthiness checks lose `false`, `0` and `''`.
- Read the operation in `generated/todoist-api.ts` before writing types: required fields, nullability, status code and response shape. Not every list uses `results`.
- Nullable response fields stay `null`, through `nullable` in `mappers/common.ts`.
- Do not export internals (`http.ts`, `raw.ts`, `generated/`) from `index.ts` or `types/`.
- Renaming or removing a public name is a breaking change, including misspelled ones such as `getProjectColaborators`.
