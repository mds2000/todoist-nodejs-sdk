import coverage from '../api-coverage.json';
import { Todoist } from '../index';

describe('api-coverage.json', () => {
  const todoist = new Todoist({ apiKey: 'test-api-key' });
  // Helpers have no endpoint of their own: they use the other methods.
  const { helpers, ...resources } = todoist;
  const sdkMethods = Object.entries(resources).flatMap(([namespace, methods]) =>
    Object.keys(methods).map((method) => `${namespace}.${method}`),
  );
  const documented = new Set([...Object.values(coverage.supported), ...Object.keys(coverage.outsideSpec)]);

  it('only lists SDK methods that exist', () => {
    expect([...documented].filter((method) => !sdkMethods.includes(method))).toEqual([]);
  });

  it('lists every SDK method (a *Page method is covered by its list method)', () => {
    expect(sdkMethods.filter((method) => !documented.has(method.replace(/Page$/, '')))).toEqual([]);
  });

  it('puts each operation in a single group', () => {
    const keys = [...Object.keys(coverage.supported), ...Object.keys(coverage.tracked), ...coverage.notPlanned];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
