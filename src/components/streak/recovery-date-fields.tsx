"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type RecoveryField = "journeyStart" | "lastFall";

/** The two journey date fields, shared by onboarding and Account. Native date pickers on purpose. */
export function RecoveryDateFields({
  journeyStart,
  lastFall,
  today,
  onJourneyStartChange,
  onLastFallChange,
  errorField,
  errorId,
  lastFallHelp,
}: {
  journeyStart: string;
  lastFall: string;
  /** Today in the member's time zone: the latest date allowed. */
  today: string;
  onJourneyStartChange: (value: string) => void;
  onLastFallChange: (value: string) => void;
  errorField?: string;
  errorId: string;
  lastFallHelp?: string;
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="journeyStart">When did your recovery journey start?</Label>
        <Input
          id="journeyStart"
          name="journeyStart"
          type="date"
          required
          max={today || undefined}
          value={journeyStart}
          onChange={(event) => onJourneyStartChange(event.target.value)}
          className="h-11"
          aria-invalid={errorField === "journeyStart" || undefined}
          aria-describedby={errorField === "journeyStart" ? `${errorId} journeyStart-help` : "journeyStart-help"}
        />
        <p id="journeyStart-help" className="text-xs text-muted-foreground">
          The day you decided to begin. You can change it later in Account.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="lastFall">When did you last fall?</Label>
        <Input
          id="lastFall"
          name="lastFall"
          type="date"
          min={journeyStart || undefined}
          max={today || undefined}
          value={lastFall}
          onChange={(event) => onLastFallChange(event.target.value)}
          className="h-11"
          aria-invalid={errorField === "lastFall" || undefined}
          aria-describedby={errorField === "lastFall" ? `${errorId} lastFall-help` : "lastFall-help"}
        />
        <p id="lastFall-help" className="text-xs text-muted-foreground">
          Leave this blank if you haven&apos;t fallen since your journey started. Your current streak counts from the
          day after.{lastFallHelp ? ` ${lastFallHelp}` : ""}
        </p>
      </div>
    </>
  );
}
