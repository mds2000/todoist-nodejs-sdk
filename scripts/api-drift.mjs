// Compares the live Todoist OpenAPI spec with api-coverage.json. Exits with 1 when they differ.
// Usage: npm run api:drift [-- path/to/openapi.json]
import { readFile } from 'node:fs/promises';

const SPEC_URL = 'https://developer.todoist.com/openapi.json';
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

const loadSpec = async (file) => {
  if (file) return JSON.parse(await readFile(file, 'utf8'));
  const response = await fetch(SPEC_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Could not download ${SPEC_URL}: HTTP ${response.status}`);
  return response.json();
};

const spec = await loadSpec(process.argv[2]);
const coverage = JSON.parse(await readFile(new URL('../api-coverage.json', import.meta.url), 'utf8'));

const live = new Map();
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    if (!METHODS.has(method)) continue;
    live.set(`${method.toUpperCase()} ${path.replace('/api/v1/', '')}`, operation);
  }
}

const supported = Object.keys(coverage.supported);
const known = new Set([...supported, ...Object.keys(coverage.tracked), ...coverage.notPlanned]);
const report = {
  'New in the API': [...live.keys()].filter((key) => !known.has(key)),
  'Removed from the API': [...known].filter((key) => !live.has(key)),
  'Supported by the SDK but deprecated': supported.filter((key) => live.get(key)?.deprecated),
};

let drift = false;
for (const [title, keys] of Object.entries(report)) {
  if (!keys.length) continue;
  drift = true;
  console.log(`${title}:`);
  for (const key of keys) console.log(`  - ${key} (${live.get(key)?.operationId ?? 'no longer in the spec'})`);
}
console.log(
  `${supported.length} supported, ${Object.keys(coverage.tracked).length} tracked, ${live.size} in the API.` +
    (drift ? '' : ' No drift.'),
);
if (drift) process.exitCode = 1;
