import { Todoist, TodoistError, User } from '../index';
import { API, errorResponse, okResponse, rawUser } from './helpers';

const expectedUser: User = {
  id: '1234567',
  email: 'user@example.com',
  fullName: 'Example User',
  avatarSmall: 'https://example.com/avatar_small.jpg',
  avatarMedium: 'https://example.com/avatar_medium.jpg',
  avatarBig: 'https://example.com/avatar_big.jpg',
  avatarS640: 'https://example.com/avatar_s640.jpg',
  isPremium: true,
  premiumStatus: 'current_personal_plan',
  premiumUntil: '2025-12-31T23:59:59Z',
  freeTrialExpiresAt: '2025-03-01T00:00:00Z',
  businessAccountId: '7654321',
  joinedAt: '2025-01-15T10:30:00Z',
  lang: 'en',
  tzInfo: { timezone: 'Europe/Madrid', gmtString: '+02:00', hours: 2, minutes: 0, isDst: true },
  dateFormat: 1,
  timeFormat: 1,
  startDay: 1,
  weekendStartDay: 6,
  nextWeek: 2,
  autoReminder: 30,
  startPage: 'inbox',
  inboxProjectId: '6XGgm6PHrGgMpCFX',
  karma: 1024,
  karmaTrend: 'up',
  dailyGoal: 5,
  weeklyGoal: 25,
  daysOff: [6, 7],
  completedCount: 42,
  completedToday: 3,
};

describe('Todoist User', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getUser', () => {
    it('sends GET /user without a body and maps the user', async () => {
      mockFetch.mockResolvedValue(okResponse(rawUser()));

      const user = await todoist.user.getUser();

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe(`${API}user`);
      expect(init.method).toBe('GET');
      expect(init.body).toBeUndefined();
      expect(user).toStrictEqual(expectedUser);
    });

    it('leaves out every credential in the response', async () => {
      const raw = rawUser({
        token: 'fake-secret-api-token',
        websocket_url: 'wss://ws.example.com/ws?token=fake-secret-websocket',
        urgent_reminder_device: {
          device_platform: 'ios',
          device_id: 'fake-secret-device-id',
          device_token: 'fake-secret-device-token',
          device_name: null,
        },
        features: { calendar_url: 'https://example.com/calendar?token=fake-secret-feature' },
        // Not in the spec: fields added by the API later must not leak either.
        future_credential: 'fake-secret-future',
      });
      mockFetch.mockResolvedValue(okResponse(raw));

      const user = await todoist.user.getUser();

      expect(JSON.stringify(raw)).toContain('fake-secret');
      expect(JSON.stringify(user)).not.toContain('fake-secret');
      expect(user).toStrictEqual(expectedUser);
    });

    it('keeps false, 0 and empty values', async () => {
      mockFetch.mockResolvedValue(
        okResponse(
          rawUser({
            full_name: '',
            is_premium: false,
            premium_status: 'not_premium',
            tz_info: { timezone: 'UTC', gmt_string: '+00:00', hours: 0, minutes: 0, is_dst: 0 },
            date_format: 0,
            time_format: 0,
            auto_reminder: 0,
            karma: 0,
            daily_goal: 0,
            weekly_goal: 0,
            days_off: [],
            completed_count: 0,
            completed_today: 0,
          }),
        ),
      );

      expect(await todoist.user.getUser()).toStrictEqual({
        ...expectedUser,
        fullName: '',
        isPremium: false,
        premiumStatus: 'not_premium',
        tzInfo: { timezone: 'UTC', gmtString: '+00:00', hours: 0, minutes: 0, isDst: false },
        dateFormat: 0,
        timeFormat: 0,
        autoReminder: 0,
        karma: 0,
        dailyGoal: 0,
        weeklyGoal: 0,
        daysOff: [],
        completedCount: 0,
        completedToday: 0,
      });
    });

    it('returns null for null and missing optional fields', async () => {
      mockFetch.mockResolvedValue(
        okResponse(
          rawUser({
            avatar_small: undefined,
            avatar_medium: undefined,
            avatar_big: undefined,
            avatar_s640: undefined,
            premium_status: null,
            premium_until: null,
            free_trial_expires_at: null,
            business_account_id: null,
            joined_at: null,
            time_format: null,
            inbox_project_id: null,
            karma_trend: null,
            completed_count: undefined,
            completed_today: undefined,
          }),
        ),
      );

      expect(await todoist.user.getUser()).toStrictEqual({
        ...expectedUser,
        avatarSmall: null,
        avatarMedium: null,
        avatarBig: null,
        avatarS640: null,
        premiumStatus: null,
        premiumUntil: null,
        freeTrialExpiresAt: null,
        businessAccountId: null,
        joinedAt: null,
        timeFormat: null,
        inboxProjectId: null,
        karmaTrend: null,
        completedCount: null,
        completedToday: null,
      });
    });

    it('throws TodoistError with status 401 when the token is not valid', async () => {
      mockFetch.mockResolvedValue(errorResponse(401, { error: 'Unauthorized', error_tag: 'UNAUTHORIZED' }));

      const error = await todoist.user.getUser().catch((e) => e);

      expect(error).toBeInstanceOf(TodoistError);
      expect(error).toMatchObject({ status: 401, errorTag: 'UNAUTHORIZED' });
    });
  });
});
