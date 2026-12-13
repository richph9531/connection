"use client";

import { useActionState, useEffect, useState } from "react";
import { RecoveryDateFields } from "@/components/streak/recovery-date-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayIn } from "@/lib/dates";
import { completeOnboarding, type OnboardingState } from "./actions";

export function OnboardingForm({ hasDisplayName }: { hasDisplayName: boolean }) {
  const [state, formAction, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});
  const [timezone, setTimezone] = useState(state.values?.timezone ?? "UTC");
  const [zones, setZones] = useState<string[]>([]);
  const [journeyStart, setJourneyStart] = useState("");
  const [lastFall, setLastFall] = useState("");

  useEffect(() => {
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const listed = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    setZones([...new Set([deviceZone, "UTC", ...listed])]);
    setTimezone(deviceZone);
    setJourneyStart(todayIn(deviceZone));
  }, []);

  // React resets the form after each submission; remount the select so it shows the kept value.
  const [submissions, setSubmissions] = useState(0);
  useEffect(() => {
    if (!state.values) return;
    setTimezone(state.values.timezone);
    setJourneyStart(state.values.journeyStart);
    setLastFall(state.values.lastFall);
    setSubmissions((count) => count + 1);
  }, [state]);

  const today = todayIn(timezone);
  const zoneOptions = zones.includes(timezone) ? zones : [timezone, ...zones];

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {!hasDisplayName && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            name="displayName"
            required
            minLength={3}
            maxLength={30}
            autoComplete="off"
            defaultValue={state.values?.displayName}
            key={state.values?.displayName}
            aria-invalid={state.field === "displayName" || undefined}
            aria-describedby={state.field === "displayName" ? "onboarding-error displayName-help" : "displayName-help"}
          />
          <p id="displayName-help" className="text-xs text-muted-foreground">
            This is how other members will see you in the community. It&apos;s up to you — choose a name that keeps you anonymous, or one that lets others recognise you.
          </p>
        </div>
      )}
      <RecoveryDateFields
        journeyStart={journeyStart}
        lastFall={lastFall}
        today={today}
        onJourneyStartChange={setJourneyStart}
        onLastFallChange={setLastFall}
        errorField={state.field}
        errorId="onboarding-error"
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="timezone">Your time zone</Label>
        <select
          key={submissions}
          id="timezone"
          name="timezone"
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
        >
          {zoneOptions.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">Used to decide when your day starts and ends.</p>
      </div>
      {state.message && (
        <p id="onboarding-error" role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
