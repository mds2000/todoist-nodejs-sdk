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
