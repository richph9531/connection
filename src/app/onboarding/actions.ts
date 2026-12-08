"use server";

import { redirect } from "next/navigation";
import { recoveryDatesSchema } from "@/lib/streak/schema";
import { createClient } from "@/lib/supabase/server";
import { displayNameSchema } from "@/lib/validation";

type OnboardingValues = { displayName: string; journeyStart: string; lastFall: string; timezone: string };
export type OnboardingField = "displayName" | "journeyStart" | "lastFall";
export type OnboardingState = { message?: string; field?: OnboardingField; values?: OnboardingValues };

export async function completeOnboarding(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const values: OnboardingValues = {
    displayName: String(formData.get("displayName") ?? ""),
    journeyStart: String(formData.get("journeyStart") ?? ""),
    lastFall: String(formData.get("lastFall") ?? ""),
    timezone: String(formData.get("timezone") || "UTC"),
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Members who already chose a display name (before the journey dates existed) only answer the dates.
  const { data: existing, error: existingError } = await supabase.from("profiles").select("display_name").eq("id", user.id).single();
  if (existingError) return { message: "Something went wrong. Please try again.", values };
  const hasName = Boolean(existing?.display_name);

  const name = hasName ? null : displayNameSchema.safeParse(values.displayName);
  if (name && !name.success) {
    return { message: name.error.issues[0]?.message ?? "Please check the form.", field: "displayName", values };
  }
  const parsed = recoveryDatesSchema.safeParse(values);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      message: issue?.message ?? "Please check the form.",
      field: issue?.path[0] as OnboardingField | undefined,
      values,
    };
  }
  const { journeyStart, lastFall, timezone } = parsed.data;

  // Time zone first, so the database checks "not in the future" against the member's own today.
  const profileUpdate = name?.success ? { timezone, display_name: name.data } : { timezone };
  const { error: profileError } = await supabase.from("profiles").update(profileUpdate).eq("id", user.id);
  if (profileError?.code === "23505") {
    return { message: "That name is already taken. Please choose another.", field: "displayName", values };
  }
  if (profileError) return { message: "Something went wrong. Please try again.", values };

  // user_id defaults to the signed-in member, and the update grant covers only the two dates.
  const { error } = await supabase
    .from("member_recovery")
    .upsert({ journey_start: journeyStart, last_fall_date: lastFall }, { onConflict: "user_id" });
  if (error) return { message: "Something went wrong. Please try again.", values };
  redirect("/checkin");
}
