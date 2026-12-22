export interface TodoistArgs {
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

/** A single page of a cursor-paginated endpoint. */
export interface Paginated<T> {
  results: T[];
  /** Cursor for the next page, or `null` when there are no more results. */
  nextCursor: string | null;
}

/** Cursor pagination params for `*Page` methods. `limit` is the page size: 50 by default on the API side, max 200. */
export interface PaginationRequest {
  cursor?: string;
  limit?: number;
}

/** Params for list methods that return every result as an array. */
export interface ListRequest {
  /** Maximum number of results to return. When omitted, every page is fetched. */
  limit?: number;
}
