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
import { validateFilters, validateQuery } from '../validation';

export const createSectionsResource = (http: HttpClient) => {
  const sections = {
    /**
     * Returns every active section of a project, or of all projects (all pages), or at most `limit` sections. For
     * archived ones, use `getArchivedSections`. Use `getSectionsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `projectId` is empty or `limit` is not a positive integer.
     *
     * @example
     * const sections = await todoist.sections.getSections({ projectId: 'project-id' });
     */
    getSections: async (request: GetSectionsRequest = {}): Promise<Section[]> => {
      validateFilters(request, ['projectId'], 'getSections');
      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => sections.getSectionsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of active sections. For the next page, pass `nextCursor` back as `cursor` with the same
     * `projectId`, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `projectId` is empty. With `status` 400 when `cursor` or `limit` is not valid.
     */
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
     * first. Use `getArchivedSectionsPage` to fetch them page by page.
     *
     * @throws {TodoistError} When `projectId` is missing or `limit` is not a positive integer. With `status` 403 when
     * you cannot view the completed tasks of the project, and 404 when the project does not exist.
     *
     * @example
     * const sections = await todoist.sections.getArchivedSections({ projectId: 'project-id', limit: 10 });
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
    /**
     * Returns one page of the archived sections of a project, most recently archived first. For the next page, pass
     * `nextCursor` back as `cursor` with the same `projectId`, until it is `null`. `limit` is the page size: 50 by
     * default, 200 at most.
     *
     * @throws {TodoistError} When `projectId` is missing. With `status` 400 when `cursor` or `limit` is not valid, 403
     * when you cannot view the completed tasks of the project, and 404 when the project does not exist.
     */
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
     * Searches active sections by name, in one project or in all of them, and returns every match (all pages), or at
     * most `limit` sections. Case-insensitive. `query` must match the whole name, unless it has the `*` wildcard. Use
     * `searchSectionsPage` to fetch the matches page by page.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, `projectId` is empty or `limit` is
     * not a positive integer.
     *
     * @example
     * const sections = await todoist.sections.searchSections({ query: 'Week *', projectId: 'project-id' });
     */
    searchSections: async (request: SearchSectionsRequest): Promise<Section[]> => {
      validateQuery(request, 'searchSections');
      validateFilters(request, ['projectId'], 'searchSections');

      const { limit: maxResults, ...filters } = request;
      return collectAllPages((cursor, limit) => sections.searchSectionsPage({ ...filters, cursor, limit }), maxResults);
    },
    /**
     * Returns one page of the active sections whose name matches `query`. For the next page, pass `nextCursor` back as
     * `cursor` with the same filters, until it is `null`. `limit` is the page size: 50 by default, 200 at most.
     *
     * @throws {TodoistError} When `query` is missing or longer than 1024 characters, or `projectId` is empty. With
     * `status` 400 when `cursor` or `limit` is not valid.
     *
     * @example
     * const { results, nextCursor } = await todoist.sections.searchSectionsPage({
     *   query: 'Week *',
     *   projectId: 'project-id',
     * });
     */
    searchSectionsPage: async (request: SearchSectionsPageRequest): Promise<Paginated<Section>> => {
      validateQuery(request, 'searchSectionsPage');
      validateFilters(request, ['projectId'], 'searchSectionsPage');

      const response = await http.callTodoistApi<RawPage<RawSection>>({
        resource: `${resources.sections}/search`,
        method: Method.Get,
        query: { query: request.query, project_id: request.projectId, cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapSection);
    },
    /**
     * Creates a section in a project and returns it.
     *
     * @throws {TodoistError} When `name` or `projectId` is missing. With `status` when Todoist rejects the section: for
     * example, when the limit of active sections of the user's plan is reached.
     *
     * @example
     * const section = await todoist.sections.createSection({ name: 'Groceries', projectId: 'project-id' });
     */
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
    /**
     * Returns one section. A deleted section is still returned, with `isDeleted: true`.
     *
     * @throws {TodoistError} When `sectionId` is missing. With `status` 404 when the section does not exist.
     */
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
    /**
     * Renames a section and returns it.
     *
     * @throws {TodoistError} When `sectionId` or `name` is missing. With `status` 404 when the section does not exist.
     *
     * @example
     * const section = await todoist.sections.updateSection({ sectionId: 'section-id', name: 'Done' });
     */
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
    /**
     * Archives a section and returns it. `getSections` only returns active sections: use `getArchivedSections`.
     *
     * @throws {TodoistError} When `sectionId` is missing. With `status` 404 when the section does not exist.
     */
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
    /**
     * Makes an archived section active again and returns it.
     *
     * @throws {TodoistError} When `sectionId` is missing. With `status` 404 when the section does not exist.
     */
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
    /**
     * Deletes a section and all of its tasks. To keep them, use `archiveSection`, or move them first with
     * `tasks.moveTask`.
     *
     * @throws {TodoistError} When `sectionId` is missing. With `status` 404 when the section does not exist.
     */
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
