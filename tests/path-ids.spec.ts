import coverage from '../api-coverage.json';
import { Todoist, TodoistError } from '../index';
import { calledUrl, errorResponse } from './helpers';

type Call = (todoist: Todoist, id: string) => Promise<unknown>;

/** Every method that puts an ID in the path: how to call it, and the expected path with `ID` in place of the ID. */
const methods: Record<string, [call: Call, path: string, search?: string]> = {
  'projects.getProjectById': [(t, id) => t.projects.getProjectById(id), 'projects/ID'],
  'projects.getProjectColaborators': [
    (t, id) => t.projects.getProjectColaborators({ projectId: id }),
    'projects/ID/collaborators',
    '?limit=200',
  ],
  'projects.updateProject': [(t, id) => t.projects.updateProject({ projectId: id, name: 'n' }), 'projects/ID'],
  'projects.archiveProject': [(t, id) => t.projects.archiveProject(id), 'projects/ID/archive'],
  'projects.unarchiveProject': [(t, id) => t.projects.unarchiveProject(id), 'projects/ID/unarchive'],
  'projects.deleteProject': [(t, id) => t.projects.deleteProject(id), 'projects/ID'],
  'sections.getSectionById': [(t, id) => t.sections.getSectionById(id), 'sections/ID'],
  'sections.updateSection': [(t, id) => t.sections.updateSection({ sectionId: id, name: 'n' }), 'sections/ID'],
  'sections.archiveSection': [(t, id) => t.sections.archiveSection(id), 'sections/ID/archive'],
  'sections.unarchiveSection': [(t, id) => t.sections.unarchiveSection(id), 'sections/ID/unarchive'],
  'sections.deleteSection': [(t, id) => t.sections.deleteSection(id), 'sections/ID'],
  'labels.getLabelById': [(t, id) => t.labels.getLabelById(id), 'labels/ID'],
  'labels.updateLabel': [(t, id) => t.labels.updateLabel({ labelId: id, name: 'n' }), 'labels/ID'],
  'labels.deleteLabel': [(t, id) => t.labels.deleteLabel(id), 'labels/ID'],
  'filters.deleteFilter': [(t, id) => t.filters.deleteFilter(id), 'filters/ID'],
  'workspaces.getWorkspaceById': [(t, id) => t.workspaces.getWorkspaceById(id), 'workspaces/ID'],
  'folders.getFolderById': [(t, id) => t.folders.getFolderById(id), 'folders/ID'],
  'folders.updateFolder': [(t, id) => t.folders.updateFolder({ folderId: id, name: 'n' }), 'folders/ID'],
  'folders.deleteFolder': [(t, id) => t.folders.deleteFolder(id), 'folders/ID'],
  'comments.getCommentById': [(t, id) => t.comments.getCommentById(id), 'comments/ID'],
  'comments.updateComment': [(t, id) => t.comments.updateComment({ commentId: id, content: 'c' }), 'comments/ID'],
  'comments.deleteComment': [(t, id) => t.comments.deleteComment(id), 'comments/ID'],
  'tasks.getTaskById': [(t, id) => t.tasks.getTaskById(id), 'tasks/ID'],
  'tasks.reopenTask': [(t, id) => t.tasks.reopenTask(id), 'tasks/ID/reopen'],
  'tasks.closeTask': [(t, id) => t.tasks.closeTask(id), 'tasks/ID/close'],
  'tasks.moveTask': [(t, id) => t.tasks.moveTask({ taskId: id, projectId: 'p1' }), 'tasks/ID/move'],
  'tasks.updateTask': [(t, id) => t.tasks.updateTask({ taskId: id, content: 'c' }), 'tasks/ID'],
  'tasks.deleteTask': [(t, id) => t.tasks.deleteTask(id), 'tasks/ID'],
  'reminders.getReminderById': [(t, id) => t.reminders.getReminderById(id), 'reminders/ID'],
  'reminders.updateReminder': [
    (t, id) => t.reminders.updateReminder({ reminderId: id, isUrgent: true }),
    'reminders/ID',
  ],
  'reminders.deleteReminder': [(t, id) => t.reminders.deleteReminder(id), 'reminders/ID'],
};

it('covers every SDK method whose endpoint has a path parameter', () => {
  const expected = Object.entries(coverage.supported)
    .filter(([operation]) => operation.includes('{'))
    .map(([, method]) => method);
  expect(Object.keys(methods).sort()).toEqual([...new Set(expected)].sort());
});

describe.each(Object.entries(methods))('%s', (_name, [call, path, search = '']) => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    // Only the URL matters here, so every request fails and no response has to be mapped.
    mockFetch = jest.fn().mockResolvedValue(errorResponse(404, { error: 'Not found' }));
    global.fetch = mockFetch;
  });

  it.each([
    ['6XGgmFVcrG5RRjVr', '6XGgmFVcrG5RRjVr'],
    ['a-b_c.d~e', 'a-b_c.d~e'],
    // Not allowed by the types, but JavaScript callers can pass a number.
    [123 as unknown as string, '123'],
    ['../projects/123', '..%2Fprojects%2F123'],
    ['1?x=y', '1%3Fx%3Dy'],
    ['1#x', '1%23x'],
    ['50%', '50%25'],
    ['%2e%2e', '%252e%252e'],
  ])('sends the ID %p as one path segment', async (id, segment) => {
    await expect(call(todoist, id)).rejects.toMatchObject({ status: 404 });
    const url = calledUrl(mockFetch);
    expect(url.pathname).toBe(`/api/v1/${path.replace('ID', segment)}`);
    expect(url.search).toBe(search);
    expect(url.hash).toBe('');
  });

  it.each(['.', '..', '\ud800'])('rejects the ID %j before any request', async (id) => {
    const promise = call(todoist, id);
    await expect(promise).rejects.toThrow(TodoistError);
    await expect(promise).rejects.toThrow('Invalid ID');
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
