import { TodoistArgs, TodoistError } from './types';

export const todoistApiUrl = 'https://api.todoist.com/api/v1/';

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

    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          // `fetch` sets the multipart `Content-Type` itself, because it has to include the boundary.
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
      const status = response.status;
      const errorBody = responseJson && typeof responseJson === 'object' ? responseJson : undefined;
      const retryAfter =
        parseRetryAfter(response.headers?.get?.('Retry-After')) ??
        (typeof errorBody?.error_extra?.retry_after === 'number' ? errorBody.error_extra.retry_after : undefined);
      const reason = errorBody?.error ?? (status ? `HTTP ${status}` : 'Unknown error');
      throw new TodoistError(this.redact(`Todoist API error${status ? ` (${status})` : ''}: ${reason}`), {
        status,
        retryAfter,
        errorTag: errorBody?.error_tag,
        errorCode: errorBody?.error_code,
        cause: this.redactDeep(errorBody),
      });
    }

    if (responseJson === undefined) {
      throw new TodoistError('Invalid JSON response from Todoist API', { status: response.status });
    }

    return responseJson;
  }
}
