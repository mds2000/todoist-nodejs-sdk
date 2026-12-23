import { Todoist, TodoistError } from '../index';
import { collectAllPages } from '../pagination';
import { errorResponse } from './helpers';

const SECRET = 'super-secret-token-0123456789abcdef';

const catchError = async (promise: Promise<unknown>): Promise<TodoistError> => {
  try {
    await promise;
  } catch (e) {
    return e as TodoistError;
  }
  throw new Error('expected promise to reject');
};

describe('Error handling', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: SECRET });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exposes status, errorTag and errorCode on 401', async () => {
    mockFetch.mockResolvedValue(
      errorResponse(401, { error: 'Unauthorized', error_code: 477, error_tag: 'UNAUTHORIZED', http_code: 401 }),
    );

    const err = await catchError(todoist.tasks.getTasks());

    expect(err).toBeInstanceOf(TodoistError);
    expect(err.status).toBe(401);
    expect(err.errorTag).toBe('UNAUTHORIZED');
    expect(err.errorCode).toBe(477);
    expect(err.retryAfter).toBeUndefined();
    expect(err.message).toBe('Todoist API error (401): Unauthorized');
  });

  it('exposes retryAfter from the Retry-After header on 429', async () => {
    mockFetch.mockResolvedValue(errorResponse(429, { error: 'Too many requests' }, { 'Retry-After': '30' }));

    const err = await catchError(todoist.labels.getLabels());

    expect(err.status).toBe(429);
    expect(err.retryAfter).toBe(30);
  });

  it('parses an HTTP-date Retry-After header', async () => {
    const inTenSeconds = new Date(Date.now() + 10_000).toUTCString();
    mockFetch.mockResolvedValue(errorResponse(429, {}, { 'Retry-After': inTenSeconds }));

    const err = await catchError(todoist.labels.getLabels());

    expect(err.retryAfter).toBeGreaterThanOrEqual(8);
    expect(err.retryAfter).toBeLessThanOrEqual(11);
  });

  it('falls back to error_extra.retry_after when the header is missing', async () => {
    mockFetch.mockResolvedValue(errorResponse(429, { error: 'Too many requests', error_extra: { retry_after: 7 } }));

    const err = await catchError(todoist.projects.getProjects());

    expect(err.status).toBe(429);
    expect(err.retryAfter).toBe(7);
  });

  it.each([
    [{ argument: 'color', explanation: `unknown ${SECRET}` }, ' (color: unknown [REDACTED])'],
    [{ argument: 'color', expected: 'Invalid color' }, ' (color: Invalid color)'],
    [{ argument: 'color', explanation: 'first', expected: 'second' }, ' (color: first)'],
    [{ argument: 'color', explanation: '', expected: 3 }, ' (color)'],
    [{ argument: 'color' }, ' (color)'],
    [{ explanation: 'unknown color' }, ' (unknown color)'],
    [{ argument: 7, explanation: { a: 1 } }, ''],
    [{ argument: '', explanation: null }, ''],
    [{ retry_after: 7, command: 'other' }, ''],
    [{}, ''],
    [null, ''],
    ['text', ''],
  ])('adds the explanation in error_extra %j to the message', async (error_extra, suffix) => {
    mockFetch.mockResolvedValue(errorResponse(400, { error: 'Invalid argument value', error_extra }));
    await expect(todoist.projects.getProjects()).rejects.toMatchObject({
      message: `Todoist API error (400): Invalid argument value${suffix}`,
      status: 400,
    });
  });

  it('handles a non-JSON error body', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Headers(),
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    });

    const err = await catchError(todoist.tasks.getTaskById('x'));

    expect(err.status).toBe(503);
    expect(err.message).toBe('Todoist API error (503): HTTP 503');
  });

  it('does not double-wrap TodoistError (message and status survive)', async () => {
    mockFetch.mockResolvedValue(errorResponse(404, { error: 'Task not found' }));

    const err = await catchError(todoist.tasks.getTaskById('x'));

    expect(err.message).not.toContain('Error calling Todoist API');
    expect(err.cause).toEqual({ error: 'Task not found' });
    expect(err.cause).not.toBeInstanceOf(TodoistError);
  });

  it('wraps network errors in a TodoistError without status', async () => {
    mockFetch.mockRejectedValue(new TypeError('fetch failed'));

    const err = await catchError(todoist.tasks.getTasks());

    expect(err).toBeInstanceOf(TodoistError);
    expect(err.status).toBeUndefined();
    expect(err.message).toBe('Network error calling Todoist API: fetch failed');
  });

  it('never leaks the token in messages or causes', async () => {
    mockFetch.mockRejectedValueOnce(new Error(`request with Bearer ${SECRET} failed`));
    const networkErr = await catchError(todoist.tasks.getTasks());

    mockFetch.mockResolvedValueOnce(errorResponse(400, { error: `bad token ${SECRET}` }));
    const httpErr = await catchError(todoist.tasks.getTasks());

    for (const err of [networkErr, httpErr]) {
      expect(err.message).not.toContain(SECRET);
      expect(err.message).toContain('[REDACTED]');
      expect(JSON.stringify(err.cause ?? null)).not.toContain(SECRET);
      expect(err.stack ?? '').not.toContain(SECRET);
    }
  });

  it('rejects an invalid JSON success body', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => {
        throw new SyntaxError('bad');
      },
    });
    const err = await catchError(todoist.tasks.getTaskById('x'));
    expect(err.message).toBe('Invalid JSON response from Todoist API');
  });
});

describe('collectAllPages', () => {
  it('stops on a repeated cursor', async () => {
    const fetchPage = jest.fn().mockResolvedValue({ results: [1], nextCursor: 'same.cursor' });
    await expect(collectAllPages(fetchPage)).rejects.toThrow('Pagination cursor repeated');
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('returns a single page when nextCursor is null', async () => {
    const fetchPage = jest.fn().mockResolvedValue({ results: [1, 2], nextCursor: null });
    await expect(collectAllPages(fetchPage)).resolves.toEqual([1, 2]);
    expect(fetchPage).toHaveBeenCalledWith(undefined, 200);
  });

  it('caps the page size at 200 and trims to maxResults', async () => {
    const fetchPage = jest
      .fn()
      .mockResolvedValueOnce({ results: Array.from({ length: 200 }, (_, i) => i), nextCursor: 'c.x' })
      .mockResolvedValueOnce({ results: Array.from({ length: 50 }, (_, i) => 200 + i), nextCursor: 'd.x' });
    const result = await collectAllPages(fetchPage, 250);
    expect(result).toHaveLength(250);
    expect(fetchPage.mock.calls).toEqual([
      [undefined, 200],
      ['c.x', 50],
    ]);
  });
});
