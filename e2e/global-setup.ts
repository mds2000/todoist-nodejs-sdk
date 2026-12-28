import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Todoist } from '../index';
import { checkAccount, deleteLeftovers } from './account';

export default async (): Promise<void> => {
  if (typeof process.loadEnvFile !== 'function') {
    throw new Error(`The end-to-end tests need Node.js 20.12 or later, and this is ${process.version}`);
  }
  const envFile = resolve(__dirname, '../.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const context = await checkAccount(process.env.TODOIST_API_KEY, process.env.TODOIST_E2E_USER_ID);
  const left = await deleteLeftovers(new Todoist({ apiKey: process.env.TODOIST_API_KEY! }), context.workspaceId);
  if (left) console.log(`\nDeleted ${left} objects that a previous run left behind.`);

  const missing = Object.entries(context.plan).flatMap(([feature, included]) => (included ? [] : [feature]));
  if (missing.length) console.log(`\nThe plan of the account does not include: ${missing.join(', ')}.`);
  // The tests refuse to run without this, so they cannot skip the check of the account.
  process.env.TODOIST_E2E_CONTEXT = JSON.stringify(context);
};
