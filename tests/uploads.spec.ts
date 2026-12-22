import { CreateCommentRequest, Todoist, TodoistError, Upload, UploadFileRequest } from '../index';
import { API, calledUrl, errorResponse, okResponse, rawComment, rawUpload } from './helpers';

const TOKEN = 'secret-token-0123456789';
const CONTENTS = 'private file contents';

const expectedUpload: Upload = {
  fileUrl: 'https://files.todoist.com/abc123/by/1234567/as/file.pdf',
  fileName: 'document.pdf',
  fileSize: 12345,
  fileType: 'application/pdf',
  resourceType: 'file',
  image: null,
  imageWidth: null,
  imageHeight: null,
  uploadState: 'completed',
};

describe('Todoist Uploads', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const sentForm = (): FormData => mockFetch.mock.calls[0][1].body;
  const sentFile = () => sentForm().get('file') as File;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: TOKEN });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('uploadFile', () => {
    it('sends bytes as multipart, without a Content-Type header, and returns the mapped upload', async () => {
      mockFetch.mockResolvedValue(okResponse(rawUpload()));
      const upload = await todoist.uploads.uploadFile({
        file: Buffer.from(CONTENTS),
        fileName: 'document.pdf',
        fileType: 'application/pdf',
        projectId: '6XGgm6PHrGgMpCFX',
      });

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe(`${API}uploads`);
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual({ Authorization: `Bearer ${TOKEN}` });
      expect([...sentForm().keys()].sort()).toEqual(['file', 'file_name', 'project_id']);
      expect(sentForm().get('file_name')).toBe('document.pdf');
      expect(sentForm().get('project_id')).toBe('6XGgm6PHrGgMpCFX');
      expect(sentFile().name).toBe('document.pdf');
      expect(sentFile().type).toBe('application/pdf');
      // A small Buffer is a view of a larger shared pool: only its own bytes must be sent.
      expect(await sentFile().text()).toBe(CONTENTS);
      expect(upload).toEqual(expectedUpload);
    });

    it('omits the fields that are not given', async () => {
      mockFetch.mockResolvedValue(okResponse(rawUpload()));
      await todoist.uploads.uploadFile({ file: new Uint8Array([0, 255]), fileName: 'a.bin' });
      expect([...sentForm().keys()].sort()).toEqual(['file', 'file_name']);
      expect(new Uint8Array(await sentFile().arrayBuffer())).toEqual(new Uint8Array([0, 255]));
    });

    it('keeps the type of a Blob unless fileType is given', async () => {
      mockFetch.mockResolvedValue(okResponse(rawUpload()));
      const file = new Blob([CONTENTS], { type: 'text/plain' });

      await todoist.uploads.uploadFile({ file, fileName: 'a.txt' });
      expect(sentFile().type).toBe('text/plain');

      mockFetch.mockClear();
      await todoist.uploads.uploadFile({ file, fileName: 'a.md', fileType: 'text/markdown' });
      expect(sentFile().type).toBe('text/markdown');
      expect(await sentFile().text()).toBe(CONTENTS);
    });

    it('sends an empty file', async () => {
      mockFetch.mockResolvedValue(okResponse(rawUpload({ file_size: 0 })));
      const upload = await todoist.uploads.uploadFile({ file: new Uint8Array(), fileName: 'empty.txt' });
      expect(sentFile().size).toBe(0);
      expect(upload.fileSize).toBe(0);
    });

    it('maps the image fields', async () => {
      const image = 'https://files.todoist.com/abc123/by/1234567/as/image.png';
      mockFetch.mockResolvedValue(okResponse(rawUpload({ image, image_width: 1200, image_height: 800 })));
      await expect(
        todoist.uploads.uploadFile({ file: new Uint8Array([1]), fileName: 'image.png' }),
      ).resolves.toMatchObject({ image, imageWidth: 1200, imageHeight: 800 });
    });

    it('fills the fields that the spec marks as optional', async () => {
      const { image, image_width, image_height, upload_state, ...required } = rawUpload();
      mockFetch.mockResolvedValue(okResponse(required));
      await expect(
        todoist.uploads.uploadFile({ file: new Uint8Array([1]), fileName: 'document.pdf' }),
      ).resolves.toEqual({ ...expectedUpload, uploadState: 'pending' });
    });

    it('returns a value that createComment takes as its attachment', async () => {
      mockFetch.mockResolvedValueOnce(okResponse(rawUpload())).mockResolvedValueOnce(okResponse(rawComment()));
      const upload = await todoist.uploads.uploadFile({ file: new Uint8Array([1]), fileName: 'document.pdf' });
      const request: CreateCommentRequest = { taskId: 't1', content: 'Hi', attachment: upload };
      await todoist.comments.createComment(request);

      const init = mockFetch.mock.calls[1][1];
      expect(init.headers).toEqual({ Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' });
      expect(JSON.parse(init.body)).toEqual({ task_id: 't1', content: 'Hi', attachment: rawUpload() });
    });

    it('reports errors like any other method, without the token or the file', async () => {
      const request = { file: Buffer.from(CONTENTS), fileName: 'document.pdf' };
      mockFetch.mockResolvedValueOnce(
        errorResponse(403, { error: `Forbidden for ${TOKEN}`, error_tag: 'FORBIDDEN', error_code: 32 }),
      );
      const httpError: TodoistError = await todoist.uploads.uploadFile(request).catch((e) => e);
      mockFetch.mockRejectedValueOnce(new Error(`request with Bearer ${TOKEN} failed`));
      const networkError: TodoistError = await todoist.uploads.uploadFile(request).catch((e) => e);

      expect(httpError).toMatchObject({ status: 403, errorTag: 'FORBIDDEN', errorCode: 32 });
      for (const error of [httpError, networkError]) {
        expect(error).toBeInstanceOf(TodoistError);
        expect(error.message).toContain('[REDACTED]');
        const everything = `${error.message} ${error.stack} ${JSON.stringify(error)} ${JSON.stringify(error.cause)}`;
        expect(everything).not.toContain(TOKEN);
        expect(everything).not.toContain(CONTENTS);
      }
    });

    it.each([
      ['no request', undefined, 'file is required to uploadFile'],
      ['no file', { fileName: 'a.txt' }, 'file is required to uploadFile'],
      ['no fileName', { file: new Uint8Array([1]) }, 'fileName is required to uploadFile'],
      ['an empty fileName', { file: new Uint8Array([1]), fileName: '' }, 'fileName is required to uploadFile'],
      ['a path', { file: './a.txt', fileName: 'a.txt' }, 'file must be a Blob or a Uint8Array in uploadFile'],
      [
        'an empty projectId',
        { file: new Uint8Array([1]), fileName: 'a.txt', projectId: '' },
        'projectId must not be empty in uploadFile',
      ],
    ])('rejects %s before any request', async (_case, request, message) => {
      const promise = todoist.uploads.uploadFile(request as unknown as UploadFileRequest);
      await expect(promise).rejects.toThrow(TodoistError);
      await expect(promise).rejects.toThrow(message);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('deleteUpload', () => {
    it('sends file_url as a query param and resolves to nothing', async () => {
      mockFetch.mockResolvedValue(okResponse('ok'));
      const fileUrl = 'https://files.todoist.com/abc123/by/1234567/as/a b&c.pdf?x=1#y';
      await expect(todoist.uploads.deleteUpload(fileUrl)).resolves.toBeUndefined();

      const url = calledUrl(mockFetch);
      expect(url.origin + url.pathname).toBe(`${API}uploads`);
      expect([...url.searchParams]).toEqual([['file_url', fileUrl]]);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
      expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
    });

    it('exposes the error tag when the file does not exist', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'File not found', error_tag: 'FILE_NOT_FOUND' }));
      await expect(todoist.uploads.deleteUpload('https://files.todoist.com/x')).rejects.toMatchObject({
        status: 404,
        errorTag: 'FILE_NOT_FOUND',
      });
    });

    it('rejects an empty fileUrl before any request', async () => {
      await expect(todoist.uploads.deleteUpload('')).rejects.toThrow('fileUrl is required to deleteUpload');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
