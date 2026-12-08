import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { computeJourney } from "./journey";

type Client = SupabaseClient<Database>;

/** Clean/not-clean results for the member's own check-ins in a date range. Never reads the note. */
export async function loadCheckInResults(supabase: Client, userId: string, first: string, last: string) {
  const { data, error } = await supabase
    .from("check_ins")
    .select("date, clean")
    .eq("user_id", userId)
    .gte("date", first)
    .lte("date", last);
  if (error) throw new Error("Could not load your check-ins");
  return new Map(data.map((row) => [row.date, row.clean]));
}

/** Creation times of the member's own posts for a milestone. */
export async function loadMilestonePostTimes(supabase: Client, userId: string, days: number) {
  const { data, error } = await supabase
    .from("posts")
    .select("created_at")
    .eq("author_id", userId)
    .eq("milestone_days", days);
  if (error) throw new Error("Could not load your milestone posts");
  return data.map((row) => row.created_at);
}

/** The member's own journey start and entered last-fall date. Null until they have completed onboarding. */
export async function loadRecovery(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from("member_recovery")
    .select("journey_start, last_fall_date")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load your recovery dates");
  return data;
}

/** Dates of the member's own "not clean" check-ins; each one is a fall. Never reads the note. */
export async function loadCheckInFalls(supabase: Client, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("check_ins")
    .select("date")
    .eq("user_id", userId)
    .eq("clean", false)
    .order("date");
  if (error) throw new Error("Could not load your check-ins");
  return data.map((row) => row.date);
}

export async function countCheckIns(supabase: Client, userId: string): Promise<number> {
  const { count, error } = await supabase
    .from("check_ins")
    .select("date", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw new Error("Could not load your check-ins");
  return count ?? 0;
}

/** The member's journey and streaks, worked out from their recovery dates and "not clean" check-ins. */
export async function loadJourney(
  supabase: Client,
  userId: string,
  recovery: { journey_start: string; last_fall_date: string | null },
  today: string,
) {
  const checkInFalls = await loadCheckInFalls(supabase, userId);
  return computeJourney({
    journeyStart: recovery.journey_start,
    enteredLastFall: recovery.last_fall_date,
    checkInFalls,
    today,
  });
}
