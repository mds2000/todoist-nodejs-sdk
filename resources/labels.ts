import { HttpClient, Method, resources } from '../http';
import { mapPage } from '../mappers/common';
import { mapLabel } from '../mappers/labels';
import { collectAllPages } from '../pagination';
import type { RawPage, RawLabel } from '../raw';
import { type GetLabelsPageRequest, type GetLabelsRequest, type Label, type Paginated } from '../types';

export const createLabelsResource = (http: HttpClient) => {
  const labels = {
    /** Returns every personal label (all pages), or at most `limit` labels. */
    getLabels: async (request: GetLabelsRequest = {}): Promise<Label[]> =>
      collectAllPages((cursor, limit) => labels.getLabelsPage({ cursor, limit }), request.limit),
    /** Returns one page of personal labels. */
    getLabelsPage: async (request: GetLabelsPageRequest = {}): Promise<Paginated<Label>> => {
      const response = await http.callTodoistApi<RawPage<RawLabel>>({
        resource: resources.labels,
        method: Method.Get,
        query: { cursor: request.cursor, limit: request.limit },
      });
      return mapPage(response, mapLabel);
    },
  };
  return labels;
};
