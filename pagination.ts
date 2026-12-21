import { Paginated, TodoistError } from './types';

/** Page size used by `getAll*` helpers: the API maximum, to minimise round trips. */
export const MAX_PAGE_LIMIT = 200;

/**
 * Walks every page of a cursor-paginated endpoint and returns all results.
 * `fetchPage` receives the cursor for the next page (`undefined` for the first one).
 */
export const collectAllPages = async <T>(
  fetchPage: (cursor: string | undefined) => Promise<Paginated<T>>,
): Promise<T[]> => {
  const all: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;

  do {
    const page = await fetchPage(cursor);
    all.push(...page.results);
    cursor = page.nextCursor ?? undefined;
    if (cursor !== undefined) {
      if (seen.has(cursor)) {
        throw new TodoistError('Pagination cursor repeated; aborting to avoid an infinite loop');
      }
      seen.add(cursor);
    }
  } while (cursor !== undefined);

  return all;
};
