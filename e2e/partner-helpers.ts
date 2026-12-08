import { execFileSync } from "node:child_process";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

function sqlString(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Sets a member's journey start (and optionally their last fall) relative to today in their own time zone.
 * Creates the row if the member has none.
 */
export function setRecovery(displayName: string, startDaysAgo: number, lastFallDaysAgo: number | null = null) {
  const fall = lastFallDaysAgo === null ? "null" : `(now() at time zone timezone)::date - ${Number(lastFallDaysAgo)}`;
  execFileSync("psql", [
    DB_URL,
    "-qc",
    `insert into public.member_recovery (user_id, journey_start, last_fall_date)
     select id, (now() at time zone timezone)::date - ${Number(startDaysAgo)}, ${fall}
     from public.profiles where display_name = ${sqlString(displayName)}
     on conflict (user_id) do update
       set journey_start = excluded.journey_start, last_fall_date = excluded.last_fall_date`,
  ]);
}

/** Sets a member's journey to start `days` days before today, with no fall entered. */
export function setStreakDays(displayName: string, days: number) {
  setRecovery(displayName, days);
}

type CheckIn = {
  daysAgo: number;
  clean: boolean;
  mood: number;
  urge: number;
  triggers: string[];
  note: string;
  share: boolean;
};

/** Adds a check-in for a member directly in the local database. */
export function addCheckIn(displayName: string, checkIn: CheckIn) {
  const triggers = `array[${checkIn.triggers.map(sqlString).join(",")}]::text[]`;
  execFileSync("psql", [
    DB_URL,
    "-qc",
    `insert into public.check_ins (user_id, date, clean, mood, urge_level, triggers, note, share_with_partner)
     select id, (now() at time zone timezone)::date - ${Number(checkIn.daysAgo)}, ${checkIn.clean}, ${Number(checkIn.mood)},
       ${Number(checkIn.urge)}, ${triggers}, ${sqlString(checkIn.note)}, ${checkIn.share}
     from public.profiles where display_name = ${sqlString(displayName)}`,
  ]);
}
