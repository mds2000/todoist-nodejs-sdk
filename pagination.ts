import { Paginated, TodoistError } from './types';

/** Largest page size the API accepts. Used when walking pages, to minimise round trips. */
export const MAX_PAGE_LIMIT = 200;

/**
 * Walks the pages of a cursor-paginated endpoint and returns the results as one array.
 *
 * `fetchPage` receives the cursor for the next page (`undefined` for the first one) and the page size to request.
 * When `maxResults` is set, it stops as soon as that many results have been collected.
 */
export const collectAllPages = async <T>(
  fetchPage: (cursor: string | undefined, limit: number) => Promise<Paginated<T>>,
  maxResults?: number,
): Promise<T[]> => {
  if (maxResults !== undefined && (!Number.isInteger(maxResults) || maxResults <= 0)) {
    throw new TodoistError('limit must be a positive integer');
  }

  const all: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;

  do {
    const remaining = maxResults === undefined ? MAX_PAGE_LIMIT : maxResults - all.length;
    const page = await fetchPage(cursor, Math.min(MAX_PAGE_LIMIT, remaining));
    all.push(...page.results);
    if (maxResults !== undefined && all.length >= maxResults) {
      return all.slice(0, maxResults);
    }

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
