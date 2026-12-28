import type { Project } from '../index';
import {
  createProject,
  expectComplete,
  expectDeleted,
  expectStatus,
  eventually,
  ids,
  onCleanup,
  tag,
  todoist,
  workspaceId,
} from './helpers';

const { projects, folders } = todoist;

describe('projects', () => {
  let main: Project;
  let child: Project;

  beforeAll(async () => {
    main = await createProject('main', {
      description: 'd',
      color: 'berry_red',
      isFavorite: true,
      viewStyle: 'board',
    });
    child = await createProject('child', { parentId: main.id });
  });

  it('createProject sends every field', () => {
    expectComplete(main);
    expect(main).toMatchObject({
      name: `${tag} main`,
      description: 'd',
      color: 'berry_red',
      isFavorite: true,
      viewStyle: 'board',
      parentId: null,
    });
    expect(child.parentId).toBe(main.id);
  });

  it('getProjectById, getProjects and getProjectsPage return them', async () => {
    expect((await projects.getProjectById(main.id)).name).toBe(main.name);
    expect(ids(await projects.getProjects())).toEqual(expect.arrayContaining([main.id, child.id]));

    const first = await projects.getProjectsPage({ limit: 1 });
    expect(first.results).toHaveLength(1);
    const second = await projects.getProjectsPage({ limit: 1, cursor: first.nextCursor! });
    expect(second.results[0]?.id).not.toBe(first.results[0]?.id);
  });

  it('searchProjects and searchProjectsPage find them by name, with * as a wildcard', async () => {
    const exact = await eventually(
      () => projects.searchProjects({ query: `${tag} main` }),
      (found) => found.length > 0,
    );
    expect(ids(exact)).toEqual([main.id]);
    expect(await projects.searchProjects({ query: `${tag}*` })).toHaveLength(2);

    const page = await projects.searchProjectsPage({ query: `${tag}*`, limit: 1 });
    expect(page.results).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));
  });

  it('updateProject sends false and empty values, and keeps the rest', async () => {
    const updated = await projects.updateProject({
      projectId: main.id,
      description: '',
      isFavorite: false,
      viewStyle: 'list',
    });

    expect(updated).toMatchObject({
      name: main.name,
      description: '',
      color: 'berry_red',
      isFavorite: false,
      viewStyle: 'list',
    });
  });

  it('archiveProject, getArchivedProjects, getArchivedProjectsPage and unarchiveProject', async () => {
    expect(await projects.archiveProject(child.id)).toMatchObject({ id: child.id, isArchived: true });
    expect(ids(await projects.getArchivedProjects())).toContain(child.id);
    expect((await projects.getArchivedProjectsPage({ limit: 1 })).results).toHaveLength(1);

    expect(await projects.unarchiveProject(child.id)).toMatchObject({ id: child.id, isArchived: false });
    expect(ids(await projects.getProjects())).toContain(child.id);
    // Todoist does not put it back under its parent.
    expect((await projects.getProjectById(child.id)).parentId).toBeNull();
  });

  it('getProjectColaborators and getProjectColaboratorsPage', async () => {
    const all = await projects.getProjectColaborators({ projectId: main.id });
    for (const person of all) expectComplete(person);

    const page = await projects.getProjectColaboratorsPage({ projectId: main.id, limit: 1 });
    expect(page.results).toHaveLength(Math.min(1, all.length));
  });

  it('getProjectPermissions returns the actions as text', async () => {
    const { projectCollaboratorActions, workspaceCollaboratorActions } = await projects.getProjectPermissions();

    expect(projectCollaboratorActions.length).toBeGreaterThan(0);
    for (const { name, actions } of [...projectCollaboratorActions, ...workspaceCollaboratorActions]) {
      expect([name, ...actions].every((text) => typeof text === 'string')).toBe(true);
    }
  });

  it('explains an invalid value', async () => {
    await expectStatus(projects.updateProject({ projectId: main.id, color: 'not_a_color' }), 400);
  });

  it('deleteProject also deletes its sub-projects, sections and tasks', async () => {
    // Makes room for another sub-project: `child` has no parent since it was unarchived.
    await projects.deleteProject(child.id);
    const nested = await createProject('nested', { parentId: main.id });
    const section = await todoist.sections.createSection({ name: 's', projectId: nested.id });
    const task = await todoist.tasks.createTask({ content: tag, projectId: nested.id });

    await projects.deleteProject(main.id);

    await expectDeleted(() => projects.getProjectById(nested.id));
    await expectDeleted(() => todoist.sections.getSectionById(section.id));
    await expectDeleted(() => todoist.tasks.getTaskById(task.id));
    const active = ids(await projects.getProjects());
    for (const { id } of [main, child, nested]) expect(active).not.toContain(id);
  });

  describe('in a workspace', () => {
    let project: Project;
    let folderId: string;

    beforeAll(async () => {
      project = await createProject('team', { workspaceId });
      const folder = await folders.createFolder({ name: `${tag} folder`, workspaceId });
      folderId = folder.id;
      onCleanup(() => folders.deleteFolder(folderId));
    });

    it('createProject with workspaceId', () => {
      expectComplete(project);
      expect(project).toMatchObject({ workspaceId, folderId: null });
    });

    it('updateProject moves it into a folder, keeps it there and takes it out', async () => {
      const projectId = project.id;

      expect((await projects.updateProject({ projectId, folderId })).folderId).toBe(folderId);
      expect((await projects.updateProject({ projectId, description: 'x' })).folderId).toBe(folderId);
      expect((await projects.updateProject({ projectId, folderId: null })).folderId).toBeNull();
      expect((await projects.getProjectById(projectId)).folderId).toBeNull();
    });

    it('a folder or a workspace that does not exist gives 404', async () => {
      await expectStatus(projects.updateProject({ projectId: project.id, folderId: '1' }), 404);
      await expectStatus(createProject('nowhere', { workspaceId: '1' }), 404);
    });
  });
});
