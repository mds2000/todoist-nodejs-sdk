import type { User } from '../types';
import type { RawUser } from '../raw';
import { nullable } from './common';

/**
 * Lists every field by hand: the raw user carries credentials (`token`, `websocket_url` and
 * `urgent_reminder_device.device_token`) that must not reach the result. Never spread it.
 */
export const mapUser = (u: RawUser): User => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name,
  avatarSmall: nullable(u.avatar_small),
  avatarMedium: nullable(u.avatar_medium),
  avatarBig: nullable(u.avatar_big),
  avatarS640: nullable(u.avatar_s640),
  isPremium: Boolean(u.is_premium),
  premiumStatus: nullable(u.premium_status),
  premiumUntil: nullable(u.premium_until),
  freeTrialExpiresAt: nullable(u.free_trial_expires_at),
  businessAccountId: nullable(u.business_account_id),
  joinedAt: nullable(u.joined_at),
  lang: u.lang,
  tzInfo: {
    timezone: u.tz_info.timezone,
    gmtString: u.tz_info.gmt_string,
    hours: u.tz_info.hours,
    minutes: u.tz_info.minutes,
    isDst: Boolean(u.tz_info.is_dst),
  },
  dateFormat: u.date_format,
  timeFormat: nullable(u.time_format),
  startDay: u.start_day,
  weekendStartDay: u.weekend_start_day,
  nextWeek: u.next_week,
  autoReminder: u.auto_reminder,
  startPage: u.start_page,
  inboxProjectId: nullable(u.inbox_project_id),
  karma: u.karma,
  karmaTrend: nullable(u.karma_trend),
  dailyGoal: u.daily_goal,
  weeklyGoal: u.weekly_goal,
  daysOff: u.days_off,
  completedCount: nullable(u.completed_count),
  completedToday: nullable(u.completed_today),
});
