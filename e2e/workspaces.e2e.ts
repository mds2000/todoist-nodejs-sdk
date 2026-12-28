import { expectComplete, expectStatus, todoist, workspaceId } from './helpers';

const { workspaces } = todoist;

describe('workspaces', () => {
  it('getWorkspaces and getWorkspaceById return the same workspace', async () => {
    const listed = (await workspaces.getWorkspaces()).find(({ id }) => id === workspaceId);
    expect(listed).toBeDefined();
    expectComplete(listed!);

    const one = await workspaces.getWorkspaceById(workspaceId);
    expectComplete(one);
    // The date has a different format in each one.
    const { createdAt, ...rest } = listed!;
    expect(one).toMatchObject(rest);
    expect(Date.parse(one.createdAt!)).toBe(Date.parse(createdAt!));
  });

  it('a workspace that does not exist gives 404', async () => {
    await expectStatus(workspaces.getWorkspaceById('1'), 404);
  });
});
