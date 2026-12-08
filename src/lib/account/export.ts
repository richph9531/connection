import { todayIn } from "@/lib/dates";
import { computeJourney } from "@/lib/streak/journey";

export const EXPORT_FORMAT_VERSION = 2;

export type ExportProfile = {
  display_name: string | null;
  role: string;
  timezone: string;
  created_at: string;
};

export type ExportRecovery = {
  journey_start_date: string;
  /** The date the member entered, if any. */
  last_fall_date: string | null;
  /** Every fall: the entered date plus each "not clean" check-in, within the journey. */
  fall_dates: string[];
  streaks: { start: string; end: string; length: number; ongoing: boolean }[];
  current_streak: number;
  best_streak: number;
};

export type ExportCheckIn = {
  date: string;
  clean: boolean;
  mood: number;
  urge_level: number;
  triggers: string[];
  heart_idols: string[];
  note: string | null;
  share_with_partner: boolean;
  created_at: string;
  updated_at: string;
};

export type ExportPost = {
  id: string;
  body: string;
  milestone_days: number | null;
  created_at: string;
  removed_at: string | null;
};

export type ExportComment = {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  removed_at: string | null;
};

export type ExportInput = {
  email: string | null;
  profile: ExportProfile;
  /** Journey dates, or null if the member has not entered them yet. */
  recovery: { journeyStart: string; lastFall: string | null } | null;
  /** Today in the member's time zone, used to work out streaks. */
  today: string;
  triggerList: string[];
  checkIns: ExportCheckIn[];
  posts: ExportPost[];
  comments: ExportComment[];
};

export type MemberExport = {
  format_version: number;
  exported_at: string;
  about: string;
  account: { email: string | null };
  profile: ExportProfile;
  recovery: ExportRecovery | null;
  trigger_list: string[];
  check_ins: ExportCheckIn[];
  posts: ExportPost[];
  comments: ExportComment[];
};

const byDate = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));

/** Builds the JSON document a member downloads from their account page. */
export function buildMemberExport(input: ExportInput, now: Date = new Date()): MemberExport {
  const journey = input.recovery
    ? computeJourney({
        journeyStart: input.recovery.journeyStart,
        enteredLastFall: input.recovery.lastFall,
        checkInFalls: input.checkIns.filter((checkIn) => !checkIn.clean).map((checkIn) => checkIn.date),
        today: input.today,
      })
    : null;
  return {
    format_version: EXPORT_FORMAT_VERSION,
    exported_at: now.toISOString(),
    about:
      "Everything Connection stores about you: your profile, recovery journey and streak history, trigger list, check-ins (including private notes), posts and comments. Keep this file somewhere safe.",
    account: { email: input.email },
    profile: input.profile,
    recovery:
      input.recovery && journey
        ? {
            journey_start_date: input.recovery.journeyStart,
            last_fall_date: input.recovery.lastFall,
            fall_dates: journey.falls,
            streaks: journey.history,
            current_streak: journey.current,
            best_streak: journey.best,
          }
        : null,
    trigger_list: input.triggerList,
    check_ins: [...input.checkIns].sort((a, b) => a.date.localeCompare(b.date)),
    posts: byDate(input.posts),
    comments: byDate(input.comments),
  };
}

/** File name for the export, dated in the member's own time zone. */
export function exportFileName(timeZone: string, now: Date = new Date()): string {
  return `connection-export-${todayIn(timeZone, now)}.json`;
}
