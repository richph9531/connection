"use client";

import { useActionState, useState } from "react";
import { updateRecoveryDates, type RecoveryDatesState } from "@/app/(app)/account/actions";
import { RecoveryDateFields } from "@/components/streak/recovery-date-fields";
import { Button } from "@/components/ui/button";
import { todayIn } from "@/lib/dates";

export function RecoveryDatesForm({
  journeyStart: savedStart,
  lastFall: savedFall,
  timezone,
}: {
  journeyStart: string;
  lastFall: string | null;
  timezone: string;
}) {
  const [state, formAction, pending] = useActionState<RecoveryDatesState, FormData>(updateRecoveryDates, {});
  const [journeyStart, setJourneyStart] = useState(savedStart);
  const [lastFall, setLastFall] = useState(savedFall ?? "");

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <RecoveryDateFields
        journeyStart={journeyStart}
        lastFall={lastFall}
        today={todayIn(timezone)}
        onJourneyStartChange={setJourneyStart}
        onLastFallChange={setLastFall}
        errorField={state.status === "error" ? state.field : undefined}
        errorId="recovery-dates-message"
        lastFallHelp="Falls you log in a check-in are counted too."
      />
      {state.status === "error" && (
        <p id="recovery-dates-message" role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      {state.status === "saved" && (
        <p id="recovery-dates-message" role="status" className="text-sm font-medium text-primary">
          Saved. Your Progress page is up to date.
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : "Save dates"}
      </Button>
    </form>
  );
}
