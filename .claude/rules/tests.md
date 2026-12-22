---
paths:
  - 'tests/**/*.ts'
---

# Tests

- Replace `global.fetch` with a `jest.fn()`. No network, no real token.
- Build payloads with the fixtures in `tests/helpers.ts`; add one per new resource, in snake_case and faithful to the spec.
- For each method, assert the HTTP method, the full URL, the parsed body, the mapped result and the validation errors.
- For optional fields, include a case with `false`, `0` or `''`, and one that checks omitted fields are not sent.
- Do not edit `tests/compat.spec.ts` to make a change pass.
