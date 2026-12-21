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
  freeTrialExpiresAt: string | null;
  businessAccountId: string | null;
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
