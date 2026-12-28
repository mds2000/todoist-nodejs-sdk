import type { Filter } from '../index';
import { expectComplete, expectStatus, ids, onCleanup, tag, todoist } from './helpers';

const { filters } = todoist;

// Free plans allow 3 filters. This file uses 1, and `sync.e2e.ts` another one.
describe('filters', () => {
  let filter: Filter;

  beforeAll(async () => {
    filter = await filters.createFilter({
      name: `${tag} filter`,
      query: 'p1 & today',
      description: 'd',
      color: 'berry_red',
      isFavorite: true,
    });
    onCleanup(() => filters.deleteFilter(filter.id));
  });

  it('createFilter sends every field', () => {
    expectComplete(filter);
    expect(filter).toMatchObject({
      name: `${tag} filter`,
      query: 'p1 & today',
      description: 'd',
      color: 'berry_red',
      isFavorite: true,
      isDeleted: false,
    });
  });

  it('getFilters returns it', async () => {
    expect((await filters.getFilters()).find(({ id }) => id === filter.id)).toEqual(filter);
  });

  it('updateFilter sends false and empty values, and keeps the rest', async () => {
    const changes = { query: 'overdue', description: '', isFavorite: false };
    expect(await filters.updateFilter({ filterId: filter.id, ...changes })).toEqual({ ...filter, ...changes });
  });

  it('updateFilter with a filter that does not exist', async () => {
    await expectStatus(filters.updateFilter({ filterId: '1', name: 'x' }), 400, 'FILTER_NOT_FOUND');
  });

  it('deleteFilter', async () => {
    await filters.deleteFilter(filter.id);
    expect(ids(await filters.getFilters())).not.toContain(filter.id);
  });
});
