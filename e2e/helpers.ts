import { Todoist, type CreateProjectRequest, type Project, type TodoistError } from '../index';
import { PREFIX, type E2EContext, type PlanFeature } from './account';

if (!process.env.TODOIST_E2E_CONTEXT) {
  throw new Error('The account was not checked. Run the end-to-end tests with: npm run test:e2e');
}
const context: E2EContext = JSON.parse(process.env.TODOIST_E2E_CONTEXT);

export const { workspaceId } = context;
export const todoist = new Todoist({ apiKey: process.env.TODOIST_API_KEY! });

/** Unique in each test file. Start with it the name of everything that a test creates. */
export const tag = `${PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A test for users whose plan includes `feature`. It is skipped for the others. */
export const itWithPlan = (feature: PlanFeature, name: string, test: () => Promise<void>) =>
  (context.plan[feature] ? it : it.skip)(`${name} [plan with ${feature}]`, test);

/** A test of what happens when the plan does not include `feature`. */
export const itWithoutPlan = (feature: PlanFeature, name: string, test: () => Promise<void>) =>
  (context.plan[feature] ? it.skip : it)(`${name} [plan without ${feature}]`, test);

const cleanups: (() => Promise<unknown>)[] = [];

/** Runs after the tests of the file, last one first. Something that is already deleted is not an error. */
export const onCleanup = (cleanup: () => Promise<unknown>) => void cleanups.push(cleanup);

afterAll(async () => {
  for (const cleanup of cleanups.reverse()) {
    await cleanup().catch((error: TodoistError) => {
      if (error.status !== 404) throw error;
    });
  }
});

/** Creates a project that is deleted at the end. Mind the limit in `jest.config.ts`. */
export const createProject = async (name: string, request: Partial<CreateProjectRequest> = {}): Promise<Project> => {
  const project = await todoist.projects.createProject({ ...request, name: `${tag} ${name}` });
  onCleanup(async () => {
    if (project.workspaceId) await todoist.projects.archiveProject(project.id);
    await todoist.projects.deleteProject(project.id);
  });
  return project;
};

/** Repeats `read` until `isReady`, for data that Todoist takes a while to show. Returns the last value either way. */
export const eventually = async <T>(
  read: () => Promise<T>,
  isReady: (value: T) => boolean,
  timeout = 20_000,
): Promise<T> => {
  const end = Date.now() + timeout;
  let value = await read();
  while (!isReady(value) && Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    value = await read();
  }
  return value;
};

const DEPRECATED = ['childOrder', 'defaultOrder', 'sectionOrder'];

/** Fails when a field of the public type is `undefined`: the API stopped sending it, or renamed it. */
export const expectComplete = (value: object): void => {
  const missing = Object.entries(value).filter(([key, field]) => field === undefined && !DEPRECATED.includes(key));
  expect(missing.map(([key]) => key)).toEqual([]);
};

export const expectStatus = (promise: Promise<unknown>, status: number, errorTag?: string) =>
  expect(promise).rejects.toMatchObject({ name: 'TodoistError', status, ...(errorTag ? { errorTag } : {}) });

/** Todoist answers 404 for some deleted objects, and returns others with `isDeleted: true`. */
export const expectDeleted = async (read: () => Promise<{ isDeleted: boolean }>): Promise<void> => {
  const isDeleted = await eventually(
    () =>
      read().then(
        (item) => item.isDeleted,
        (error: TodoistError) => {
          if (error.status !== 404) throw error;
          return true;
        },
      ),
    (deleted) => deleted,
  );
  expect(isDeleted).toBe(true);
};

export const ids = (items: { id: string | null }[]) => items.map(({ id }) => id);

const DAY = 24 * 60 * 60 * 1000;
/** ISO date and time, some days from now. */
export const dateTime = (days: number) => new Date(Date.now() + days * DAY).toISOString();
/** YYYY-MM-DD, some days from now. */
export const date = (days: number) => dateTime(days).slice(0, 10);
