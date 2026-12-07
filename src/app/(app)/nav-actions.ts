"use server";

import { type NavAlerts, sectionFor, toNavAlerts } from "@/lib/nav/alerts";
import { createClient } from "@/lib/supabase/server";

/** Marks the section on `pathname` as seen, then returns the dots the menu should show. */
export async function refreshNavAlerts(pathname: string): Promise<NavAlerts> {
  const supabase = await createClient();
  const section = sectionFor(pathname);
  if (section) await supabase.rpc("mark_seen", { section });
  const { data } = await supabase.rpc("nav_alerts").maybeSingle();
  return toNavAlerts(data);
}
