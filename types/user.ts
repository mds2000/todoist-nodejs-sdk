export interface UserTimezone {
  /** IANA name such as `Europe/Madrid`, or a fixed offset such as `GMT +10:00`. */
  timezone: string;
  /** Current offset from GMT, as `±HH:MM`. */
  gmtString: string;
  /** Hours part of the current offset. */
  hours: number;
  /** Minutes part of the current offset. */
  minutes: number;
  /** Whether daylight saving time is in effect now. */
  isDst: boolean;
}

/** The authenticated user. Credentials in the API response, such as the API token, are left out on purpose. */
export interface User {
  /** The user ID used in assignments, comments and reminders. */
  id: string;
  email: string;
  fullName: string;
  /** URL of a 35x35 image, or `null` when the user has no avatar. */
  avatarSmall: string | null;
  /** URL of a 60x60 image, or `null` when the user has no avatar. */
  avatarMedium: string | null;
  /** URL of a 195x195 image, or `null` when the user has no avatar. */
  avatarBig: string | null;
  /** URL of a 640x640 image, or `null` when the user has no avatar. */
  avatarS640: string | null;
  /** Whether the user has a Todoist Pro subscription. */
  isPremium: boolean;
  /** Why the user is premium. */
  premiumStatus: 'not_premium' | 'current_personal_plan' | 'legacy_personal_plan' | 'teams_business_member' | null;
  /** When the subscription ends, without the grace period. Informational only. */
  premiumUntil: string | null;
  /** Date and time in ISO 8601 format, or `null` when the API does not send it. */
  freeTrialExpiresAt: string | null;
  businessAccountId: string | null;
  /** Date and time in ISO 8601 format, or `null` when the API does not send it. */
  joinedAt: string | null;
  /** Language code, such as `en` or `pt_BR`. */
  lang: string;
  tzInfo: UserTimezone;
  /** `0`: DD-MM-YYYY. `1`: MM-DD-YYYY. */
  dateFormat: 0 | 1;
  /** `0`: 24h, such as 13:00. `1`: 12h, such as 1:00pm. */
  timeFormat: 0 | 1 | null;
  /** First day of the week, from 1 (Monday) to 7 (Sunday). */
  startDay: number;
  /** Day used when a task is scheduled for the weekend, from 1 (Monday) to 7 (Sunday). */
  weekendStartDay: number;
  /** Day used when a task is postponed to next week, from 1 (Monday) to 7 (Sunday). */
  nextWeek: number;
  /** Default time of automatic reminders, in minutes. */
  autoReminder: number;
  /** Default view, such as `inbox`, `today` or `project?id=1234`. */
  startPage: string;
  inboxProjectId: string | null;
  /** Karma score. */
  karma: number;
  /** `-` means no change. */
  karmaTrend: 'up' | 'down' | '-' | null;
  /** Tasks to complete per day. */
  dailyGoal: number;
  /** Tasks to complete per week. */
  weeklyGoal: number;
  /** Days off, from 1 (Monday) to 7 (Sunday). */
  daysOff: number[];
  /** Tasks completed in total, or `null` when the API does not send it. */
  completedCount: number | null;
  /** Tasks completed today, or `null` when the API does not send it. */
  completedToday: number | null;
}

/** Tasks completed in one project during a day or a week. */
export interface ProjectCompletions {
  /** Project ID. */
  id: string;
  /** Number of tasks completed. */
  completed: number;
}

export interface DailyCompletions {
  /** Day, as `YYYY-MM-DD`. */
  date: string;
  /** Breakdown by project. */
  items: ProjectCompletions[];
  /** Tasks completed on this day across all projects. */
  totalCompleted: number;
}

export interface WeeklyCompletions {
  /** First day of the week (Monday), as `YYYY-MM-DD`. */
  from: string;
  /** Last day of the week (Sunday), as `YYYY-MM-DD`. */
  to: string;
  /** Breakdown by project. */
  items: ProjectCompletions[];
  /** Tasks completed during this week across all projects. */
  totalCompleted: number;
}

export interface KarmaGraphPoint {
  /** Day, as `YYYY-MM-DD`. */
  date: string;
  /** Average karma score on this day. */
  karmaAvg: number;
}

/**
 * Why karma went up. `1`: tasks added. `2`: tasks completed. `3`: advanced features. `4`: signup. `5`: beta upgrade.
 * `6`: support activity. `7`: premium upgrade. `8`: getting started. `9`: daily goal reached. `10`: weekly goal reached.
 */
export type PositiveKarmaReason = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Why karma went down. `50`: tasks overdue. `51`: tasks postponed. `52`: the user is inactive. */
export type NegativeKarmaReason = 50 | 51 | 52;

export interface KarmaUpdate {
  /** When the update happened, as an ISO 8601 datetime, or `null` when the API does not send it. */
  time: string | null;
  /** Karma score after the update. */
  newKarma: number;
  /** Karma gained. */
  positiveKarma: number;
  /** Karma lost, as a negative value. */
  negativeKarma: number;
  positiveKarmaReasons: PositiveKarmaReason[];
  negativeKarmaReasons: NegativeKarmaReason[];
}

export interface Streak {
  /** Consecutive days in a daily streak, or weeks in a weekly one. */
  count: number;
  /** First day, as `YYYY-MM-DD`, or `null` when there is no streak. */
  start: string | null;
  /** Last day, as `YYYY-MM-DD`, or `null` when there is no streak. */
  end: string | null;
}

export interface ProductivityGoals {
  userId: string;
  /** Tasks to complete per day. */
  dailyGoal: number;
  /** Tasks to complete per week. */
  weeklyGoal: number;
  /** Weekdays excluded from daily goals, from 1 (Monday) to 7 (Sunday), like `User.daysOff`. */
  ignoreDays: number[];
  /** Whether vacation mode is on. */
  vacationMode: boolean;
  /** Whether karma tracking is off. */
  karmaDisabled: boolean;
  currentDailyStreak: Streak;
  currentWeeklyStreak: Streak;
  /** The daily streak before the current one. */
  lastDailyStreak: Streak;
  /** The weekly streak before the current one. */
  lastWeeklyStreak: Streak;
  /** The longest daily streak. */
  maxDailyStreak: Streak;
  /** The longest weekly streak. */
  maxWeeklyStreak: Streak;
}

/** Completed task counts, karma, goals and streaks of the authenticated user. */
export interface ProductivityStats {
  /** The last 7 days, in chronological order. */
  daysItems: DailyCompletions[];
  /** The last 4 weeks, in chronological order. Only available on the Pro and Business plans; empty when the API does not send it. */
  weekItems: WeeklyCompletions[];
  /** Color name of each project, by project ID. */
  projectColors: Record<string, string>;
  /** Tasks completed in total. */
  completedCount: number;
  /** Current karma score. */
  karma: number;
  /** `up` or `down`, according to the API documentation. */
  karmaTrend: string;
  /** Karma score over time. */
  karmaGraphData: KarmaGraphPoint[];
  /** Net karma change of the most recent update: karma gained plus karma lost, which is negative. */
  karmaLastUpdate: number;
  /** Recent karma updates. */
  karmaUpdateReasons: KarmaUpdate[];
  goals: ProductivityGoals;
}
