// Code written against the published 0.0.12 API must keep compiling and working.
// If a change here is needed, it is a breaking change for existing users.
import { Project, Section, Task, Todoist, TodoistError } from '../index';
import { okResponse, rawProject, rawSection, rawTask } from './helpers';

describe('0.0.12 compatibility', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('projects.getProjects / getArchivedProjects still return Project[] and accept { limit }', async () => {
    mockFetch.mockResolvedValue(okResponse({ results: [rawProject()], next_cursor: null }));

    const projects: Project[] = await todoist.projects.getProjects({ limit: 10 });
    const archived: Project[] = await todoist.projects.getArchivedProjects();

    expect(projects.map((p) => p.name)).toEqual(['Inbox']);
    expect(archived.length).toBe(1);
    // Fields from 0.0.12 still type-check (deprecated, undefined in v1)
    expect(projects[0]?.childOrder).toBeUndefined();
    expect(projects[0]?.defaultOrder).toBeUndefined();
  });

  it('sections.getSections still returns Section[] and accepts { projectId, limit }', async () => {
    mockFetch.mockResolvedValue(okResponse({ results: [rawSection()], next_cursor: null }));

    const sections: Section[] = await todoist.sections.getSections({ projectId: 'p1', limit: 5 });

    expect(sections.map((s) => s.name)).toEqual(['Groceries']);
    expect(sections[0]?.sectionOrder).toBeUndefined();
  });

  it('tasks.getTasks still returns Task[] and accepts the 0.0.12 filters', async () => {
    mockFetch.mockResolvedValue(okResponse({ results: [rawTask()], next_cursor: null }));

    const tasks: Task[] = await todoist.tasks.getTasks({ projectId: 'p1', ids: ['a'], label: 'work', limit: 50 });

    expect(tasks[0]?.content).toBe('Buy milk');
  });

  it('errors are still TodoistError instances', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers(),
      json: async () => ({ error: 'Project not found' }),
    });
    await expect(todoist.projects.getProjectById('x')).rejects.toBeInstanceOf(TodoistError);
  });
});
