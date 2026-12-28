import { TodoistError, type CommentParent, type GetAttachmentsRequest } from './types';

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

/** Requires a task or a project, and not both. */
export const validateCommentParent = (request: CommentParent | undefined, method: string): void => {
  const given = [request?.taskId, request?.projectId].filter((id) => id !== undefined && id !== null);
  if (given.length !== 1 || !given[0]) {
    throw new TodoistError(`exactly one of taskId or projectId is required to ${method}`);
  }
};

/** Requires a task, a section or a project, and only one of them. */
export const validateAttachmentParent = (request: GetAttachmentsRequest | undefined, method: string): void => {
  const given = [request?.taskId, request?.sectionId, request?.projectId].filter((id) => id !== undefined);
  if (given.length !== 1 || !given[0]) {
    throw new TodoistError(`exactly one of taskId, sectionId or projectId is required to ${method}`);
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
