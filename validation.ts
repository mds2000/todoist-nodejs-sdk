import { TodoistError } from './types';

/**
 * Rejects filters that are empty (`''` or `null`). Only `undefined` means "no filter": an ID that is empty by mistake
 * must not turn a filtered list into the whole account.
 */
export const validateFilters = <T extends object>(
  request: T,
  filters: readonly (keyof T & string)[],
  method: string,
): void => {
  for (const filter of filters) {
    const value = request[filter];
    if (value === '' || value === null) {
      throw new TodoistError(`${filter} must not be empty in ${method}`);
    }
  }
};

/** Largest `query` the API accepts, in characters. */
const MAX_QUERY_LENGTH = 1024;

/** Requires a `query` of a length that the API accepts. */
export const validateQuery = (request: { query: string }, method: string): void => {
  if (!request?.query) {
    throw new TodoistError(`query is required to ${method}`);
  }
  if (request.query.length > MAX_QUERY_LENGTH) {
    throw new TodoistError(`query must be at most ${MAX_QUERY_LENGTH} characters`);
  }
};
