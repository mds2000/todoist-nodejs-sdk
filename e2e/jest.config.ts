import base from '../jest.config';

export default {
  ...base,
  rootDir: '..',
  testMatch: ['<rootDir>/e2e/*.e2e.ts'],
  globalSetup: '<rootDir>/e2e/global-setup.ts',
  globalTeardown: '<rootDir>/e2e/global-teardown.ts',
  // Free plans allow 5 personal projects. `projects.e2e.ts` uses 2 at a time and every other file uses 1 at most.
  maxWorkers: 2,
  testTimeout: 60_000,
};
