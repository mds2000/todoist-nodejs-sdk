import type { Folder } from '../index';
import { createProject, expectComplete, expectStatus, ids, onCleanup, tag, todoist, workspaceId } from './helpers';

const { folders, projects } = todoist;

describe('folders', () => {
  let one: Folder;
  let two: Folder;

  beforeAll(async () => {
    const create = async (name: string) => {
      const folder = await folders.createFolder({ name: `${tag} ${name}`, workspaceId });
      onCleanup(() => folders.deleteFolder(folder.id));
      return folder;
    };
    one = await create('one');
    two = await create('two');
  });

  it('createFolder returns the folder', () => {
    expectComplete(one);
    expect(one).toMatchObject({ name: `${tag} one`, workspaceId, isDeleted: false });
  });

  it('getFolderById, getFolders and getFoldersPage return them', async () => {
    expect(await folders.getFolderById(one.id)).toEqual(one);
    expect(ids(await folders.getFolders({ workspaceId }))).toEqual(expect.arrayContaining([one.id, two.id]));

    const first = await folders.getFoldersPage({ workspaceId, limit: 1 });
    const second = await folders.getFoldersPage({ workspaceId, limit: 1, cursor: first.nextCursor! });
    expect(second.results[0]?.id).not.toBe(first.results[0]?.id);
  });

  it('updateFolder renames it', async () => {
    const name = `${tag} renamed`;
    expect(await folders.updateFolder({ folderId: two.id, name })).toEqual({ ...two, name });
  });

  it('deleteFolder keeps its projects', async () => {
    const project = await createProject('in a folder', { workspaceId });
    await projects.updateProject({ projectId: project.id, folderId: one.id });

    await folders.deleteFolder(one.id);

    expect(ids(await folders.getFolders({ workspaceId }))).not.toContain(one.id);
    expect((await projects.getProjectById(project.id)).folderId).toBeNull();
    await expectStatus(folders.getFolderById(one.id), 404);
  });
});
