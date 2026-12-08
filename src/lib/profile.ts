import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: recovery }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, role, timezone").eq("id", user.id).single(),
    supabase.from("member_recovery").select("journey_start, last_fall_date").eq("user_id", user.id).maybeSingle(),
  ]);

  // Members without a name or without their recovery dates finish onboarding first.
  if (!profile?.display_name || !recovery) redirect("/onboarding");
  return { supabase, user, profile, recovery };
}
