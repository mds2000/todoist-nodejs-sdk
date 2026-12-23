export interface TodoistArgs {
  /** Personal API token, from the integrations settings of Todoist, or a token obtained with OAuth. */
  apiKey: string;
}

export interface TodoistErrorOptions {
  /** Underlying cause (e.g. the parsed API error body or a network error). Never contains the API token. */
  cause?: unknown;
  /** HTTP status code returned by the Todoist API, when the error comes from an HTTP response. */
  status?: number;
  /** Seconds to wait before retrying, from the `Retry-After` header or `error_extra.retry_after`. */
  retryAfter?: number;
  /** Todoist `error_tag`, e.g. `UNAUTHORIZED`, `NOT_FOUND`. */
  errorTag?: string;
  /** Todoist numeric `error_code`. */
  errorCode?: number;
}

/**
 * Thrown by every method of the SDK when something fails.
 *
 * Without `status`, the request was not sent (an argument is missing or not valid) or there was no response (network
 * error). With `status`, it comes from the response of Todoist, and `message` includes the argument that it rejected and
 * why, when Todoist says so. The text can change: use `status` and `errorTag` in code.
 *
 * Any method can fail with 401 when the token is not valid, and with 429 when there are too many requests: wait
 * `retryAfter` seconds, when present, before you try again. The SDK does not retry.
 *
 * The API token never appears in the error.
 *
 * @example
 * try {
 *   await todoist.tasks.getTaskById('task-id');
 * } catch (error) {
 *   if (error instanceof TodoistError && error.status === 404) {
 *     console.log('The task does not exist');
 *   } else {
 *     throw error;
 *   }
 * }
 */
export class TodoistError extends Error {
  /** HTTP status code returned by the Todoist API, if any (e.g. 401, 403, 404, 429). */
  public readonly status?: number;
  /** Seconds to wait before retrying, if the API provided it (typically on 429). */
  public readonly retryAfter?: number;
  /** Todoist `error_tag`, if provided in the error body. */
  public readonly errorTag?: string;
  /** Todoist numeric `error_code`, if provided in the error body. */
  public readonly errorCode?: number;

  constructor(message: string, options?: TodoistErrorOptions | { cause?: unknown }) {
    super(message, options && 'cause' in options ? { cause: options.cause } : undefined);
    this.name = 'TodoistError';
    const opts = (options ?? {}) as TodoistErrorOptions;
    if (opts.status !== undefined) this.status = opts.status;
    if (opts.retryAfter !== undefined) this.retryAfter = opts.retryAfter;
    if (opts.errorTag !== undefined) this.errorTag = opts.errorTag;
    if (opts.errorCode !== undefined) this.errorCode = opts.errorCode;
  }
}

/** One page of results, returned by the `getXPage` and `searchXPage` methods. */
export interface Paginated<T> {
  results: T[];
  /** Cursor for the next page, or `null` when there are no more results. */
  nextCursor: string | null;
}

/** Pagination of the `getXPage` and `searchXPage` methods, which return one page. */
export interface PaginationRequest {
  /**
   * `nextCursor` of the previous page. Omit it for the first page. Only valid with the same filters, and not meant to
   * be stored.
   */
  cursor?: string;
  /** Page size: 50 by default, 200 at most. */
  limit?: number;
}

/** Params of the methods that return every result as an array. */
export interface ListRequest {
  /**
   * Maximum number of results in total, not per page. When omitted, every page is fetched, with one request per 200
   * results.
   */
  limit?: number;
}
