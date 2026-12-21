import type { Paginated } from '../types';

/** Returns `value` if defined, otherwise `null`. Keeps explicit nulls from the API as `null`. */
export const nullable = <T>(value: T | null | undefined): T | null => (value === undefined ? null : value);

/** Maps a raw `{ results, next_cursor }` page using `mapItem`. */
export const mapPage = <T>(response: any, mapItem: (raw: any) => T): Paginated<T> => ({
  results: (response?.results ?? []).map(mapItem),
  nextCursor: nullable(response?.next_cursor),
});
