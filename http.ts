import { TodoistArgs, TodoistError, type DownloadedFile } from './types';

export const todoistApiUrl = 'https://api.todoist.com/api/v1/';

/** Where Todoist keeps uploaded files. They need the API token. */
const FILES_ORIGIN = 'https://files.todoist.com';
/** Where Todoist sends whoever asks for a file without a valid token: to the login page. */
const LOGIN_ORIGIN = 'https://app.todoist.com';
const MAX_REDIRECTS = 5;

export const resources = {
  tasks: 'tasks',
  projects: 'projects',
  sections: 'sections',
  labels: 'labels',
  notes: 'notes',
  reminders: 'reminders',
  activities: 'activities',
  events: 'events',
  comments: 'comments',
  user: 'user',
  uploads: 'uploads',
  sync: 'sync',
  filters: 'filters',
  workspaces: 'workspaces',
  folders: 'folders',
};

export enum Method {
  Get = 'GET',
  Post = 'POST',
  Put = 'PUT',
  Delete = 'DELETE',
}

export interface TodoistCallArgs {
  resource: string;
  method: Method;
  body?: any;
  query?: Record<string, string | number | boolean | null | undefined>;
}

/**
 * Escapes an ID so that it is always a single segment of a request path. `encodeURIComponent` keeps `.` and `..`, which
 * `fetch` resolves as relative paths, so they are rejected.
 */
export const pathId = (id: string): string => {
  let segment: string | undefined;
  try {
    segment = encodeURIComponent(id);
  } catch {
    // Malformed text, such as a lone surrogate, cannot be encoded.
  }
  if (segment === undefined || segment === '.' || segment === '..') {
    throw new TodoistError('Invalid ID: it cannot be used in a request URL');
  }
  return segment;
};

/** Parses a `Retry-After` header (delta-seconds or HTTP-date) into seconds. */
const parseRetryAfter = (header: string | null | undefined): number | undefined => {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(header);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
};

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/** What the API says about the cause of an error, such as `color: Invalid color`. Empty when it says nothing. */
const explain = (errorExtra: any): string =>
  // The reason is in `explanation` or, more often, in `expected`.
  [errorExtra?.argument, [errorExtra?.explanation, errorExtra?.expected].find(isText)].filter(isText).join(': ');

/** Authenticated transport shared by every resource. Not part of the public API. */
export class HttpClient {
  private readonly apiKey: string;

  constructor({ apiKey }: TodoistArgs) {
    if (!apiKey) {
      throw new TodoistError('Todoist apiKey is required');
    }

    this.apiKey = apiKey;
  }

  /** Removes the API token from any string that could end up in an error. */
  private redact(text: string): string {
    return text.split(this.apiKey).join('[REDACTED]');
  }

  /** Returns a JSON-safe copy of `value` with the API token redacted from every string. */
  private redactDeep(value: unknown): unknown {
    if (value === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(value), (_key, v) => (typeof v === 'string' ? this.redact(v) : v));
    } catch {
      return undefined;
    }
  }

  /** Error for a failed request, or for a failed command of a sync request, from the body that the API sent. */
  toApiError(body: any, status?: number, retryAfter?: number): TodoistError {
    const errorBody = body && typeof body === 'object' ? body : undefined;
    const reason = errorBody?.error ?? (status ? `HTTP ${status}` : 'Unknown error');
    const explanation = explain(errorBody?.error_extra);
    const bodyRetryAfter = errorBody?.error_extra?.retry_after;
    const message = `Todoist API error${status ? ` (${status})` : ''}: ${reason}${explanation && ` (${explanation})`}`;
    return new TodoistError(this.redact(message), {
      status,
      retryAfter: retryAfter ?? (typeof bodyRetryAfter === 'number' ? bodyRetryAfter : undefined),
      errorTag: errorBody?.error_tag,
      errorCode: errorBody?.error_code,
      cause: this.redactDeep(errorBody),
    });
  }

  /**
   * Downloads a file from Todoist or from any other server. Redirects are followed by hand, to decide in each one
   * whether to send the API token: only Todoist files get it. Todoist redirects to another host to serve the file.
   *
   * It does not return `Blob`: this class is in the published types, which must compile without the DOM library.
   */
  async downloadFile(fileUrl: string): Promise<DownloadedFile> {
    const fail = (reason: string, details?: { status?: number; retryAfter?: number }) =>
      new TodoistError(this.redact(`Could not download the file: ${reason}`), details);
    const parse = (value: string, base?: URL): URL => {
      let url: URL | undefined;
      try {
        url = new URL(value, base);
      } catch {
        // Handled below, like any other URL that cannot be downloaded.
      }
      if (url?.protocol !== 'https:' && url?.protocol !== 'http:') throw fail('its URL is not valid');
      return url;
    };

    let url = parse(fileUrl);
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      let response: Response;
      try {
        response = await fetch(url.href, {
          headers: url.origin === FILES_ORIGIN ? { Authorization: `Bearer ${this.apiKey}` } : {},
          redirect: 'manual',
        });
        if (response.ok) return await response.blob();
        // The body is not needed. Without this, the connection stays open.
        await response.body?.cancel();
      } catch (error) {
        throw fail(`network error: ${error instanceof Error ? error.message : String(error)}`);
      }

      const { status, headers } = response;
      const location = status >= 300 && status < 400 ? headers.get('Location') : null;
      if (!location) {
        throw fail(`HTTP ${status}`, { status, retryAfter: parseRetryAfter(headers.get('Retry-After')) });
      }
      const next = parse(location, url);
      if (url.origin === FILES_ORIGIN && next.origin === LOGIN_ORIGIN) {
        throw fail('Todoist asked to log in. Check the API token');
      }
      url = next;
    }
    throw fail('too many redirects');
  }

  async callTodoistApi<T = any>({ resource, method, body, query }: TodoistCallArgs): Promise<T> {
    let url = `${todoistApiUrl}${resource}`;
    if (query) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
      }
      const qs = params.toString();
      if (qs) url += `?${qs}`;
    }

    const isForm = body instanceof URLSearchParams || (typeof FormData !== 'undefined' && body instanceof FormData);

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          // `fetch` sets the `Content-Type` of a form itself. A multipart one has to include the boundary.
          ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        },
        body: isForm ? body : body ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new TodoistError(this.redact(`Network error calling Todoist API: ${reason}`));
    }

    // Handle 204 No Content responses (e.g., DELETE, close, reopen)
    if (response.status === 204) {
      return undefined as T;
    }

    let responseJson: any;
    try {
      responseJson = await response.json();
    } catch {
      responseJson = undefined;
    }

    if (!response.ok) {
      throw this.toApiError(responseJson, response.status, parseRetryAfter(response.headers?.get?.('Retry-After')));
    }

    if (responseJson === undefined) {
      throw new TodoistError('Invalid JSON response from Todoist API', { status: response.status });
    }

    return responseJson;
  }
}
