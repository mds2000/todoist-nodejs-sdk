import { HttpClient, Method, resources } from '../http';
import { mapUser } from '../mappers/user';
import type { RawUser } from '../raw';
import type { User } from '../types';

export const createUserResource = (http: HttpClient) => {
  const user = {
    /**
     * Returns the user that owns the API token. Useful to check a token: an invalid one throws `TodoistError` with
     * `status` 401. The result never includes the token.
     */
    getUser: async (): Promise<User> => {
      const response = await http.callTodoistApi<RawUser>({
        resource: resources.user,
        method: Method.Get,
      });
      return mapUser(response);
    },
  };
  return user;
};
