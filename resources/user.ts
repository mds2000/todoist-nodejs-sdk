import { HttpClient, Method, resources } from '../http';
import { mapProductivityStats, mapUser } from '../mappers/user';
import type { RawProductivityStats, RawUser } from '../raw';
import type { ProductivityStats, User } from '../types';

export const createUserResource = (http: HttpClient) => {
  const user = {
    /**
     * Returns the user that owns the API token. Useful to check a token. The result never includes the token.
     *
     * @throws {TodoistError} With `status` 401 when the token is not valid.
     */
    getUser: async (): Promise<User> => {
      const response = await http.callTodoistApi<RawUser>({
        resource: resources.user,
        method: Method.Get,
      });
      return mapUser(response);
    },

    /**
     * Returns the productivity statistics of the user that owns the API token: tasks completed in each of the last 7
     * days and 4 weeks, with a breakdown by project, plus karma, goals and streaks. Weekly statistics are only
     * available on the Pro and Business plans.
     *
     * @throws {TodoistError} With `status` 401 when the token is not valid.
     */
    getProductivityStats: async (): Promise<ProductivityStats> => {
      const response = await http.callTodoistApi<RawProductivityStats>({
        resource: `${resources.tasks}/completed/stats`,
        method: Method.Get,
      });
      return mapProductivityStats(response);
    },
  };
  return user;
};
