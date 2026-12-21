import { HttpClient, Method, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapSection } from '../mappers/sections';
import { collectAllPages } from '../pagination';
import type { RawPage, RawSection } from '../raw';
import {
  TodoistError,
  type CreateSectionRequest,
  type GetSectionsPageRequest,
  type GetSectionsRequest,
  type Paginated,
  type Section,
  type UpdateSectionRequest,
} from '../types';

export const createSectionsResource = (http: HttpClient) => {
  const sections = {
    /** Returns every section (all pages), or at most `limit` sections. */
    getSections: async ({ limit: maxResults, ...filters }: GetSectionsRequest = {}): Promise<Section[]> =>
      collectAllPages((cursor, limit) => sections.getSectionsPage({ ...filters, cursor, limit }), maxResults),
    /** Returns one page of sections. */
    getSectionsPage: async (request: GetSectionsPageRequest = {}): Promise<Paginated<Section>> => {
      const response = await http.callTodoistApi<RawPage<RawSection>>({
        resource: resources.sections,
        method: Method.Get,
        query: { project_id: request.projectId, cursor: request.cursor, limit: request.limit },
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
        resource: `${resources.sections}/${sectionId}`,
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
        resource: `${resources.sections}/${request.sectionId}`,
        method: Method.Post,
        body: {
          name: request.name,
        },
      });
      return mapSection(response);
    },
    /** Deletes a section and all of its tasks. */
    deleteSection: async (sectionId: string): Promise<void> => {
      if (!sectionId) {
        throw new TodoistError('sectionId is required to deleteSection');
      }

      await http.callTodoistApi({
        resource: `${resources.sections}/${sectionId}`,
        method: Method.Delete,
      });
    },
  };
  return sections;
};
