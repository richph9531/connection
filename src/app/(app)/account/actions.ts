"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteAccountSchema } from "@/lib/account/delete-account";
import { requireProfile } from "@/lib/profile";
import { recoveryDatesSchema, START_AFTER_FALL_MESSAGE } from "@/lib/streak/schema";
import { createClient } from "@/lib/supabase/server";

export type DeleteAccountState = { message?: string };

export async function deleteAccount(_prev: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const parsed = deleteAccountSchema.safeParse({ confirmation: String(formData.get("confirmation") ?? "") });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Please confirm to continue." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { message: "Something went wrong and nothing was deleted. Please try again." };

  // The login is already gone; this clears the session cookies in the browser.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/help?deleted=1");
}

export type RecoveryDatesState = {
  status?: "saved" | "error";
  message?: string;
  field?: "journeyStart" | "lastFall";
  values?: { journeyStart: string; lastFall: string };
};

export async function updateRecoveryDates(_prev: RecoveryDatesState, formData: FormData): Promise<RecoveryDatesState> {
  const values = {
    journeyStart: String(formData.get("journeyStart") ?? ""),
    lastFall: String(formData.get("lastFall") ?? ""),
  };
  const { supabase, user, profile, recovery } = await requireProfile();

  const parsed = recoveryDatesSchema.safeParse({ ...values, timezone: profile.timezone });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0] as RecoveryDatesState["field"];
    // A later journey start than the saved last fall needs both dates updated together.
    const keptOldFall = Boolean(recovery.last_fall_date) && values.lastFall === recovery.last_fall_date;
    const message = field === "lastFall" && keptOldFall && values.lastFall < values.journeyStart
      ? START_AFTER_FALL_MESSAGE
      : (issue?.message ?? "Please check the dates.");
    return { status: "error", message, field, values };
  }

  const { error } = await supabase
    .from("member_recovery")
    .update({ journey_start: parsed.data.journeyStart, last_fall_date: parsed.data.lastFall })
    .eq("user_id", user.id);
  if (error) {
    return { status: "error", message: "We couldn't save your dates. Please try again.", values };
  }

  revalidatePath("/", "layout");
  return { status: "saved", values };
}
