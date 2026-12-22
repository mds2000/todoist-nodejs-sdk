import type { ProductivityGoals, ProductivityStats, ProjectCompletions, Streak, User } from '../types';
import type { RawProductivityStats, RawUser } from '../raw';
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

const mapProjectCompletions = (p: RawProductivityStats['days_items'][number]['items'][number]): ProjectCompletions => ({
  id: p.id,
  completed: p.completed,
});

const mapStreak = (s: RawProductivityStats['goals']['current_daily_streak']): Streak => ({
  count: s.count,
  start: nullable(s.start),
  end: nullable(s.end),
});

const mapGoals = (g: RawProductivityStats['goals']): ProductivityGoals => ({
  user: g.user,
  userId: g.user_id,
  dailyGoal: g.daily_goal,
  weeklyGoal: g.weekly_goal,
  ignoreDays: g.ignore_days,
  vacationMode: Boolean(g.vacation_mode),
  karmaDisabled: Boolean(g.karma_disabled),
  currentDailyStreak: mapStreak(g.current_daily_streak),
  currentWeeklyStreak: mapStreak(g.current_weekly_streak),
  lastDailyStreak: mapStreak(g.last_daily_streak),
  lastWeeklyStreak: mapStreak(g.last_weekly_streak),
  maxDailyStreak: mapStreak(g.max_daily_streak),
  maxWeeklyStreak: mapStreak(g.max_weekly_streak),
});

export const mapProductivityStats = (s: RawProductivityStats): ProductivityStats => ({
  daysItems: s.days_items.map((day) => ({
    date: day.date,
    items: day.items.map(mapProjectCompletions),
    totalCompleted: day.total_completed,
  })),
  // Required in the spec, but also described as only available on paid plans.
  weekItems: (s.week_items ?? []).map((week) => ({
    from: week.from,
    to: week.to,
    items: week.items.map(mapProjectCompletions),
    totalCompleted: week.total_completed,
  })),
  // The keys are project IDs: keep them as they are.
  projectColors: { ...s.project_colors },
  completedCount: s.completed_count,
  karma: s.karma,
  karmaTrend: s.karma_trend,
  karmaGraphData: s.karma_graph_data.map((point) => ({ date: point.date, karmaAvg: point.karma_avg })),
  karmaLastUpdate: s.karma_last_update,
  karmaUpdateReasons: s.karma_update_reasons.map((update) => ({
    time: nullable(update.time),
    newKarma: update.new_karma,
    positiveKarma: update.positive_karma,
    negativeKarma: update.negative_karma,
    positiveKarmaReasons: update.positive_karma_reasons,
    negativeKarmaReasons: update.negative_karma_reasons,
  })),
  goals: mapGoals(s.goals),
});
