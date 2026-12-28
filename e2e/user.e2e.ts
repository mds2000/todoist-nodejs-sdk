import { Todoist } from '../index';
import { expectComplete, expectStatus, todoist } from './helpers';

describe('user', () => {
  it('getUser returns the user, without the token', async () => {
    const user = await todoist.user.getUser();

    expectComplete(user);
    expect(user.id).toBe(process.env.TODOIST_E2E_USER_ID);
    expect(user.tzInfo.timezone).toEqual(expect.any(String));
    expect(JSON.stringify(user).includes(process.env.TODOIST_API_KEY!)).toBe(false);
  });

  it('getProductivityStats returns every field', async () => {
    const stats = await todoist.user.getProductivityStats();

    for (const part of [stats, stats.goals, ...stats.daysItems, ...stats.weekItems, ...stats.karmaUpdateReasons]) {
      expectComplete(part);
    }
    expect(stats.goals.userId).toBe(process.env.TODOIST_E2E_USER_ID);
  });

  it('an invalid token gives 401', async () => {
    await expectStatus(new Todoist({ apiKey: 'invalid-token' }).user.getUser(), 401);
  });
});
