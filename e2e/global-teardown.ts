import { Todoist } from '../index';
import { deleteLeftovers, type E2EContext } from './account';

export default async (): Promise<void> => {
  const { workspaceId }: E2EContext = JSON.parse(process.env.TODOIST_E2E_CONTEXT!);
  await deleteLeftovers(new Todoist({ apiKey: process.env.TODOIST_API_KEY! }), workspaceId);
  console.log('\nEverything that the tests created was deleted.');
};
