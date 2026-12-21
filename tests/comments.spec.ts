import { Comment, CreateCommentRequest, FileAttachment, GetCommentsRequest, Todoist, TodoistError } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawComment } from './helpers';

const expectedComment: Comment = {
  id: '6XGgmFQrx44wfGHr',
  postedUid: '1234567',
  content: 'Looks good to me.',
  fileAttachment: null,
  uidsToNotify: ['1234567'],
  isDeleted: false,
  postedAt: '2025-01-15T10:30:00Z',
  reactions: { '👍': ['1234567'] },
};

const rawAttachment = {
  file_name: 'image.png',
  file_url: 'https://files.todoist.com/abc/image.png',
  file_size: 0,
  file_type: 'image/png',
  resource_type: 'image',
  upload_state: 'completed',
  image: 'https://files.todoist.com/abc/image.png',
  image_width: 1200,
  image_height: 800,
  tn_l: ['https://files.todoist.com/abc/l.png', 528, 528],
  tn_m: ['https://files.todoist.com/abc/m.png', 288, 288],
  tn_s: ['https://files.todoist.com/abc/s.png', 96, 96],
  file_duration: null,
};

const attachment: FileAttachment = {
  fileName: 'image.png',
  fileUrl: 'https://files.todoist.com/abc/image.png',
  fileSize: 0,
  fileType: 'image/png',
  resourceType: 'image',
  uploadState: 'completed',
  image: 'https://files.todoist.com/abc/image.png',
  imageWidth: 1200,
  imageHeight: 800,
  tnL: ['https://files.todoist.com/abc/l.png', 528, 528],
  tnM: ['https://files.todoist.com/abc/m.png', 288, 288],
  tnS: ['https://files.todoist.com/abc/s.png', 96, 96],
  fileDuration: null,
};

describe('Todoist Comments', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body);

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getCommentsPage', () => {
    it('sends snake_case params and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawComment()], next_cursor: 'n.c' }));
      const page = await todoist.comments.getCommentsPage({ taskId: 't1', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(url.origin + url.pathname).toBe(`${API}comments`);
      expect(Object.fromEntries(url.searchParams)).toEqual({ task_id: 't1', cursor: 'a.b', limit: '20' });
      expect(page).toEqual({ results: [expectedComment], nextCursor: 'n.c' });
    });

    it('filters by project', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await todoist.comments.getCommentsPage({ projectId: 'p1' });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}comments?project_id=p1`);
    });
  });

  describe('getComments', () => {
    it('walks every page keeping the parent', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawComment({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawComment({ id: '2' })], next_cursor: null }));
      const comments = await todoist.comments.getComments({ projectId: 'p1' });
      expect(comments).toEqual([
        { ...expectedComment, id: '1' },
        { ...expectedComment, id: '2' },
      ]);
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        project_id: 'p1',
        cursor: 'c2.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse({ results: [rawComment({ id: '1' }), rawComment({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.comments.getComments({ taskId: 't1', limit: 1 })).resolves.toHaveLength(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('getCommentById', () => {
    it('returns the mapped comment', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment()));
      await expect(todoist.comments.getCommentById('c1')).resolves.toEqual(expectedComment);
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}comments/c1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
    });

    it('keeps null fields as null', async () => {
      mockFetch.mockResolvedValue(
        okResponse(rawComment({ posted_uid: null, uids_to_notify: null, posted_at: null, reactions: null })),
      );
      await expect(todoist.comments.getCommentById('c1')).resolves.toEqual({
        ...expectedComment,
        postedUid: null,
        uidsToNotify: null,
        postedAt: null,
        reactions: null,
      });
    });

    it('maps the attachment', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment({ file_attachment: rawAttachment })));
      const comment = await todoist.comments.getCommentById('c1');
      expect(comment.fileAttachment).toEqual(attachment);
    });

    it('exposes the status on failure', async () => {
      mockFetch.mockResolvedValue(errorResponse(404, { error: 'Not found' }));
      await expect(todoist.comments.getCommentById('c1')).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('createComment', () => {
    it('sends only the given fields and returns the mapped comment', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment()));
      const comment = await todoist.comments.createComment({ taskId: 't1', content: 'Hi' });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}comments`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(sentBody()).toEqual({ task_id: 't1', content: 'Hi' });
      expect(comment).toEqual(expectedComment);
    });

    it('sends every field in snake_case, including 0, null and empty values', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment()));
      await todoist.comments.createComment({ projectId: 'p1', content: 'Hi', attachment, uidsToNotify: [] });
      expect(sentBody()).toEqual({
        project_id: 'p1',
        content: 'Hi',
        attachment: rawAttachment,
        uids_to_notify: [],
      });
    });

    it('sends user IDs as numbers', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment()));
      await todoist.comments.createComment({ taskId: 't1', content: 'Hi', uidsToNotify: [12345678] });
      expect(sentBody().uids_to_notify).toEqual([12345678]);
    });
  });

  describe('updateComment', () => {
    it('sends the content and returns the mapped comment', async () => {
      mockFetch.mockResolvedValue(okResponse(rawComment({ content: 'New' })));
      const comment = await todoist.comments.updateComment({ commentId: 'c1', content: 'New' });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}comments/c1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(sentBody()).toEqual({ content: 'New' });
      expect(comment).toEqual({ ...expectedComment, content: 'New' });
    });

    it('throws when the API answers null (nothing updated)', async () => {
      mockFetch.mockResolvedValue(okResponse(null));
      const update = todoist.comments.updateComment({ commentId: 'c1', content: 'New' });
      await expect(update).rejects.toThrow(TodoistError);
      await expect(update).rejects.toThrow('Todoist did not update the comment');
    });
  });

  describe('deleteComment', () => {
    it('handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.comments.deleteComment('c1')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}comments/c1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });
  });

  describe('validation', () => {
    const invalidParents = [
      ['none', {}],
      ['both', { taskId: 't1', projectId: 'p1' }],
      ['an empty one', { taskId: '' }],
      ['one empty and one set', { taskId: '', projectId: 'p1' }],
    ] as const;

    it.each(invalidParents)('needs exactly one of taskId and projectId: %s', async (_case, parent) => {
      const message = 'exactly one of taskId or projectId is required to';
      const list = parent as unknown as GetCommentsRequest;
      const create = { ...parent, content: 'Hi' } as unknown as CreateCommentRequest;
      await expect(todoist.comments.getComments(list)).rejects.toThrow(`${message} getComments`);
      await expect(todoist.comments.getCommentsPage(list)).rejects.toThrow(`${message} getCommentsPage`);
      await expect(todoist.comments.createComment(create)).rejects.toThrow(`${message} createComment`);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('expresses the rule in the types', async () => {
      // @ts-expect-error both parents
      await expect(todoist.comments.getComments({ taskId: 't1', projectId: 'p1' })).rejects.toThrow(TodoistError);
      // @ts-expect-error no parent
      await expect(todoist.comments.getComments({})).rejects.toThrow(TodoistError);
    });

    it('validates the other required params', async () => {
      const { comments } = todoist;
      await expect(comments.createComment({ taskId: 't1', content: '' })).rejects.toThrow(
        'content is required to createComment',
      );
      await expect(comments.getCommentById('')).rejects.toThrow('commentId is required to getCommentById');
      await expect(comments.updateComment({ commentId: '', content: 'x' })).rejects.toThrow(
        'commentId is required to updateComment',
      );
      await expect(comments.updateComment({ commentId: 'c1', content: '' })).rejects.toThrow(
        'content is required to updateComment',
      );
      await expect(comments.deleteComment('')).rejects.toThrow('commentId is required to deleteComment');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
