import { Todoist, TodoistError, type AttachFileRequest } from '../index';
import { API, calledUrl, errorResponse, okResponse, rawComment, rawUpload } from './helpers';

const FILE_URL = 'https://files.todoist.com/abc123/by/1234567/as/file.pdf';

describe('Todoist Helpers', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const requests = () => mockFetch.mock.calls.map(([url, { method }]) => `${method} ${new URL(url).pathname}`);
  const UPLOAD = 'POST /api/v1/uploads';
  const COMMENT = 'POST /api/v1/comments';
  const DELETE_UPLOAD = 'DELETE /api/v1/uploads';

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  describe('attachFile', () => {
    const file = Buffer.from('contents');
    const request: AttachFileRequest = { taskId: 'task-1', file, fileName: 'document.pdf' };

    it('uploads the file and attaches it to a comment of the task', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(okResponse(rawComment({ content: 'The agenda' })));

      const comment = await todoist.helpers.attachFile({
        ...request,
        fileType: 'application/pdf',
        content: 'The agenda',
        uidsToNotify: [1234567],
      });

      expect(requests()).toEqual([UPLOAD, COMMENT]);
      const form: FormData = mockFetch.mock.calls[0][1].body;
      expect([...form.keys()].sort()).toEqual(['file', 'file_name']);
      expect((form.get('file') as File).type).toBe('application/pdf');
      expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toEqual({
        task_id: 'task-1',
        content: 'The agenda',
        uids_to_notify: [1234567],
        attachment: rawUpload(),
      });
      expect(comment.content).toBe('The agenda');
    });

    it('uses the project in both requests, and the file name as the default content', async () => {
      mockFetch.mockResolvedValueOnce(okResponse(rawUpload())).mockResolvedValueOnce(okResponse(rawComment()));

      await todoist.helpers.attachFile({ projectId: 'project-1', file, fileName: 'document.pdf' });

      expect(mockFetch.mock.calls[0][1].body.get('project_id')).toBe('project-1');
      expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({
        project_id: 'project-1',
        content: 'document.pdf',
      });
    });

    it.each([
      ['no parent', { taskId: undefined }, 'exactly one of taskId or projectId is required to attachFile'],
      ['two parents', { projectId: 'p' }, 'exactly one of taskId or projectId is required to attachFile'],
      ['an empty content', { content: '' }, 'content must not be empty in attachFile'],
      ['no file', { file: undefined }, 'file is required to uploadFile'],
      ['no file name', { fileName: '' }, 'fileName is required to uploadFile'],
    ])('rejects %s before any request', async (_name, change, message) => {
      await expect(todoist.helpers.attachFile({ ...request, ...change } as any)).rejects.toThrow(
        new TodoistError(message),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('does not create the comment when the upload fails', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Too big' }));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 403 });
      expect(requests()).toEqual([UPLOAD]);
    });

    it('deletes the file when Todoist rejects the comment', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(errorResponse(404, { error: 'Task not found' }))
        .mockResolvedValueOnce(okResponse('ok'));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 404 });

      expect(requests()).toEqual([UPLOAD, COMMENT, DELETE_UPLOAD]);
      expect(calledUrl(mockFetch, 2).href.startsWith(`${API}uploads?`)).toBe(true);
      expect(calledUrl(mockFetch, 2).searchParams.get('file_url')).toBe(FILE_URL);
    });

    it('throws the error of the comment even when the file cannot be deleted', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse(rawUpload()))
        .mockResolvedValueOnce(errorResponse(429, { error: 'Too many requests' }, { 'Retry-After': '30' }))
        .mockResolvedValueOnce(errorResponse(500, {}));

      await expect(todoist.helpers.attachFile(request)).rejects.toMatchObject({ status: 429, retryAfter: 30 });
      expect(requests()).toEqual([UPLOAD, COMMENT, DELETE_UPLOAD]);
    });

    it.each([
      ['a 5xx', () => Promise.resolve(errorResponse(503, {}))],
      ['no response', () => Promise.reject(new Error('socket hang up'))],
    ])('keeps the file after %s, because the comment may exist', async (_name, respond) => {
      mockFetch.mockResolvedValueOnce(okResponse(rawUpload())).mockImplementationOnce(respond);

      await expect(todoist.helpers.attachFile(request)).rejects.toBeInstanceOf(TodoistError);
      expect(requests()).toEqual([UPLOAD, COMMENT]);
    });
  });
});
