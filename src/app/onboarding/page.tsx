import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: recovery }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    supabase.from("member_recovery").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (profile?.display_name && recovery) redirect("/checkin");
  const returning = Boolean(profile?.display_name);

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Welcome {returning ? "back" : "to Connection"}</h1>
        <p className="text-sm text-muted-foreground">
          {returning
            ? "We've added a recovery journey to Progress. Two quick questions, then you're in."
            : "A few quick questions and you're in."}
        </p>
      </div>
      <OnboardingForm hasDisplayName={returning} />
    </main>
  );
}
