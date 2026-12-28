import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Todoist } from '../index';

// Only reads the files: the end-to-end tests run with `npm run test:e2e`.
describe('end-to-end tests', () => {
  it.each(Object.entries(new Todoist({ apiKey: 'test-api-key' })))(
    'e2e/%s.e2e.ts uses every method',
    (resource, methods) => {
      const file = resolve(__dirname, `../e2e/${resource}.e2e.ts`);
      const code = existsSync(file) ? readFileSync(file, 'utf8') : '';

      expect(Object.keys(methods).filter((method) => !new RegExp(`\\b${method}\\(`).test(code))).toEqual([]);
    },
  );
});
