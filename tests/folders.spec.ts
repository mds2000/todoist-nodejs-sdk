import { Todoist, TodoistError, type Folder } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawFolder } from './helpers';

const expectedFolder: Folder = {
  id: '1234',
  name: 'Design',
  workspaceId: '123456',
  defaultOrderKey: 'a1V',
  isDeleted: false,
};

describe('Todoist Folders', () => {
  const todoist = new Todoist({ apiKey: 'test-api-key' });
  const mockFetch = jest.fn();
  const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body);

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch;
  });

  it('getFoldersPage sends the workspace and returns a mapped page', async () => {
    mockFetch.mockResolvedValue(okResponse({ results: [rawFolder({ default_order_key: null })], next_cursor: 'n.c' }));
    const page = await todoist.folders.getFoldersPage({ workspaceId: '123456', cursor: 'a.b', limit: 3 });
    const url = calledUrl(mockFetch);
    expect(url.pathname).toBe('/api/v1/folders');
    expect(Object.fromEntries(url.searchParams)).toEqual({ workspace_id: '123456', cursor: 'a.b', limit: '3' });
    expect(page).toEqual({ results: [{ ...expectedFolder, defaultOrderKey: null }], nextCursor: 'n.c' });
  });

  it('getFolders walks every page with the same workspace', async () => {
    mockFetch
      .mockResolvedValueOnce(okResponse({ results: [rawFolder({ id: '1' })], next_cursor: 'c2.x' }))
      .mockResolvedValueOnce(okResponse({ results: [rawFolder({ id: '2' })], next_cursor: null }));
    const folders = await todoist.folders.getFolders({ workspaceId: '9' });
    expect(folders.map(({ id }) => id)).toEqual(['1', '2']);
    expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
      workspace_id: '9',
      cursor: 'c2.x',
      limit: '200',
    });
  });

  it('getFolders respects limit as a maximum', async () => {
    mockFetch.mockResolvedValue(okResponse({ results: [rawFolder(), rawFolder()], next_cursor: 'c.x' }));
    await expect(todoist.folders.getFolders({ workspaceId: '9', limit: 1 })).resolves.toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it.each(['getFolders', 'getFoldersPage'] as const)('%s requires workspaceId', async (method) => {
    for (const request of [undefined, {}, { workspaceId: '' }, { workspaceId: null }]) {
      await expect(todoist.folders[method](request as any)).rejects.toThrow(
        new TodoistError(`workspaceId is required to ${method}`),
      );
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('getFolderById gets and maps one folder', async () => {
    mockFetch.mockResolvedValue(okResponse(rawFolder()));
    await expect(todoist.folders.getFolderById('1234')).resolves.toEqual(expectedFolder);
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}folders/1234`);
    expect(mockFetch.mock.calls[0][1].method).toBe('GET');
  });

  it('createFolder sends every field in snake_case', async () => {
    mockFetch.mockResolvedValue(okResponse(rawFolder()));
    const request = { name: 'Design', workspaceId: '123456', defaultOrderKey: 'a1V' };
    await expect(todoist.folders.createFolder(request)).resolves.toEqual(expectedFolder);
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}folders`);
    expect(mockFetch.mock.calls[0][1].method).toBe('POST');
    expect(sentBody()).toEqual({ name: 'Design', workspace_id: '123456', default_order_key: 'a1V' });
  });

  it('createFolder omits undefined fields and requires name and workspaceId', async () => {
    mockFetch.mockResolvedValue(okResponse(rawFolder()));
    await todoist.folders.createFolder({ name: 'a', workspaceId: '1', defaultOrderKey: undefined });
    expect(sentBody()).toEqual({ name: 'a', workspace_id: '1' });
    await expect(todoist.folders.createFolder({ name: '', workspaceId: '1' })).rejects.toThrow(
      'name is required to createFolder',
    );
    await expect(todoist.folders.createFolder({ name: 'a', workspaceId: '' })).rejects.toThrow(
      'workspaceId is required to createFolder',
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ name: 'New' }, { name: 'New' }],
    [{ defaultOrderKey: 'a2' }, { default_order_key: 'a2' }],
  ])('updateFolder sends only %j, without folderId', async (fields, body) => {
    mockFetch.mockResolvedValue(okResponse(rawFolder()));
    await expect(todoist.folders.updateFolder({ folderId: '1234', ...fields })).resolves.toEqual(expectedFolder);
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}folders/1234`);
    expect(mockFetch.mock.calls[0][1].method).toBe('POST');
    expect(sentBody()).toEqual(body);
  });

  it('updateFolder requires folderId and at least one field', async () => {
    await expect(todoist.folders.updateFolder({ folderId: '', name: 'a' })).rejects.toThrow(
      'folderId is required to updateFolder',
    );
    await expect(todoist.folders.updateFolder({ folderId: '1', name: undefined })).rejects.toThrow(
      'name or defaultOrderKey is required to updateFolder',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('deleteFolder handles 204', async () => {
    mockFetch.mockResolvedValue(noContentResponse());
    await expect(todoist.folders.deleteFolder('1234')).resolves.toBeUndefined();
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}folders/1234`);
    expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
  });

  it.each(['getFolderById', 'deleteFolder'] as const)('%s requires folderId and exposes the status', async (method) => {
    await expect(todoist.folders[method]('')).rejects.toThrow(`folderId is required to ${method}`);
    expect(mockFetch).not.toHaveBeenCalled();
    mockFetch.mockResolvedValue(errorResponse(404, { error: 'Folder not found' }));
    await expect(todoist.folders[method]('1')).rejects.toMatchObject({ status: 404 });
  });
});
