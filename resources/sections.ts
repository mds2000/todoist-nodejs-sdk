import { HttpClient, Method, pathId, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapSection } from '../mappers/sections';
import { collectAllPages } from '../pagination';
import type { RawArchivedSectionsPage, RawPage, RawSection } from '../raw';
import {
  TodoistError,
  type CreateSectionRequest,
  type GetArchivedSectionsPageRequest,
  type GetArchivedSectionsRequest,
  type GetSectionsPageRequest,
  type GetSectionsRequest,
  type Paginated,
  type SearchSectionsPageRequest,
  type SearchSectionsRequest,
  type Section,
  type UpdateSectionRequest,
} from '../types';
import { validateFilters } from '../validation';

export const createSectionsResource = (http: HttpClient) => {
  const sections = {
    /** Returns every section (all pages), or at most `limit` sections. */
    getSections: async (request: GetSectionsRequest = {}): Promise<Section[]> => {
      validateFilters(request, ['projectId'], 'getSections');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => sections.getSectionsPage({ ...filters, cursor, limit }), maxResults);
    },
    /** Returns one page of sections. */
    getSectionsPage: async (request: GetSectionsPageRequest = {}): Promise<Paginated<Section>> => {
      validateFilters(request, ['projectId'], 'getSectionsPage');

      const response = await http.callTodoistApi<RawPage<RawSection>>({
        resource: resources.sections,
        method: Method.Get,
        query: { project_id: request.projectId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapSection);
    },
    /**
     * Returns every archived section of a project (all pages), or at most `limit` sections, most recently archived
     * first. Throws `TodoistError` with `status` 403 when you cannot view the completed tasks of the project.
     */
    getArchivedSections: async (request: GetArchivedSectionsRequest): Promise<Section[]> => {
      if (!request?.projectId) {
        throw new TodoistError('projectId is required to getArchivedSections');
      }

      const { limit: maxResults, ...filters } = request;
      return collectAllPages(
        (cursor, limit) => sections.getArchivedSectionsPage({ ...filters, cursor, limit }),
        maxResults,
      );
    },
    /** Returns one page of the archived sections of a project, most recently archived first. */
    getArchivedSectionsPage: async (request: GetArchivedSectionsPageRequest): Promise<Paginated<Section>> => {
      if (!request?.projectId) {
        throw new TodoistError('projectId is required to getArchivedSectionsPage');
      }

      const response = await http.callTodoistApi<RawArchivedSectionsPage>({
        resource: `${resources.sections}/archived`,
        method: Method.Get,
        query: { project_id: request.projectId, cursor: request.cursor, limit: request.limit },
      });
      // `has_more` is not needed: the API omits `next_cursor` when there is no next page.
      return mapPage({ results: response.sections ?? [], next_cursor: response.next_cursor ?? null }, mapSection);
    },
    /**
     * Searches active sections by name in one project or in all of them and returns every match (all pages), or at most
     * `limit` sections. Case-insensitive; `*` in `query` is a wildcard.
     *
     * Throws `TodoistError` without calling the API when `query` is missing or empty, `projectId` is empty or `limit`
     * is not a positive integer, and with `status` when the API rejects the request, such as 401 for an invalid token.
     *
     * @example
     * const sections = await todoist.sections.searchSections({ query: 'Week *', projectId: 'project-id' });
     */
    searchSections: async (request: SearchSectionsRequest): Promise<Section[]> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchSections');
      }
      validateFilters(request, ['projectId'], 'searchSections');

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => sections.searchSectionsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the active sections whose name matches `query`. To get the next page, pass `nextCursor` back
     * as `cursor` with the same filters; it is `null` on the last page.
     *
     * Throws `TodoistError` in the same cases as `searchSections`, except that the API checks `limit` (200 at most).
     *
     * @example
     * const { results, nextCursor } = await todoist.sections.searchSectionsPage({
     *   query: 'Week *',
     *   projectId: 'project-id',
     * });
     */
    searchSectionsPage: async (request: SearchSectionsPageRequest): Promise<Paginated<Section>> => {
      if (!request?.query) {
        throw new TodoistError('query is required to searchSectionsPage');
      }
      validateFilters(request, ['projectId'], 'searchSectionsPage');

      const response = await http.callTodoistApi<RawPage<RawSection>>({
        resource: `${resources.sections}/search`,
        method: Method.Get,
        query: { query: request.query, project_id: request.projectId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapSection);
    },
    /** Creates a section in a project and returns it. */
    createSection: async (request: CreateSectionRequest): Promise<Section> => {
      if (!request.name) {
        throw new TodoistError('name is required to createSection');
      }
      if (!request.projectId) {
        throw new TodoistError('projectId is required to createSection');
      }

      const response = await http.callTodoistApi<RawSection>({
        resource: resources.sections,
        method: Method.Post,
        body: {
          name: request.name,
          project_id: request.projectId,
          ...(request.order !== undefined ? { order: request.order } : {}),
        },
      });
      return mapSection(response);
    },
    /** Returns one section. Throws `TodoistError` with `status` 404 when it does not exist. */
    getSectionById: async (sectionId: string): Promise<Section> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to getSectionById');
      }

      const response = await http.callTodoistApi<RawSection>({
        resource: `${resources.sections}/${pathId(sectionId)}`,
        method: Method.Get,
      });
      return mapSection(response);
    },
    /** Renames a section and returns it. */
    updateSection: async (request: UpdateSectionRequest): Promise<Section> => {
      if (!request.sectionId) {
        throw new TodoistError('sectionId is required to updateSection');
      }
      if (!request.name) {
        throw new TodoistError('name is required to updateSection');
      }

      const response = await http.callTodoistApi<RawSection>({
        resource: `${resources.sections}/${pathId(request.sectionId)}`,
        method: Method.Post,
        body: {
          name: request.name,
        },
      });
      return mapSection(response);
    },
    /** Archives a section and returns it. `getSections` only returns active sections: use `getArchivedSections`. */
    archiveSection: async (sectionId: string): Promise<Section> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to archiveSection');
      }

      const response = await http.callTodoistApi<RawSection>({
        resource: `${resources.sections}/${pathId(sectionId)}/archive`,
        method: Method.Post,
      });
      return mapSection(response);
    },
    /** Makes an archived section active again and returns it. */
    unarchiveSection: async (sectionId: string): Promise<Section> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to unarchiveSection');
      }

      const response = await http.callTodoistApi<RawSection>({
        resource: `${resources.sections}/${pathId(sectionId)}/unarchive`,
        method: Method.Post,
      });
      return mapSection(response);
    },
    /** Deletes a section and all of its tasks. */
    deleteSection: async (sectionId: string): Promise<void> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to deleteSection');
      }

      await http.callTodoistApi({
        resource: `${resources.sections}/${pathId(sectionId)}`,
        method: Method.Delete,
      });
    },
  };
  return sections;
};
