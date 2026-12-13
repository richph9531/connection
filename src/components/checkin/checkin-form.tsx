"use client";

import { Lock, Pencil, X } from "lucide-react";
import { type ReactNode, type SetStateAction, useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { clearDrafts, loadDraft, saveDraft } from "@/lib/checkin/draft";
import {
  HEART_IDOL_GROUPS,
  MOODS,
  NOTE_MAX_LENGTH,
  sameTrigger,
  TRIGGER_LIST_MAX,
  TRIGGER_MAX_LENGTH,
  triggerLabel,
} from "@/lib/checkin/options";
import type { CheckInFormValues } from "@/lib/checkin/schema";
import { cn } from "@/lib/utils";

type State = {
  status?: "saved" | "error";
  message?: string;
  values?: CheckInFormValues;
  submittedAt?: number;
};
type Action = (prev: State, formData: FormData) => Promise<State>;

const EMPTY: CheckInFormValues = {
  clean: "",
  mood: "",
  urgeLevel: "0",
  triggers: [],
  triggerOptions: [],
  triggerListEdited: false,
  heartIdols: [],
  note: "",
  shareWithPartner: true,
};

// Ice blue (0) to red hot (10), used for the gauge handle.
function urgeColor(level: number): string {
  const hue = 200 - (Math.min(Math.max(level, 0), 10) / 10) * 200;
  return `hsl(${hue} 85% 55%)`;
}

const choice =
  "flex cursor-pointer items-center justify-center rounded-lg border border-input bg-background text-sm font-medium transition-colors select-none hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-checked:hover:bg-primary/90 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

export function CheckInForm({
  action,
  date,
  initial,
  triggerOptions,
  draftKey,
}: {
  action: Action;
  date: string;
  initial: CheckInFormValues | null;
  triggerOptions: string[];
  draftKey: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const isUpdate = Boolean(initial) || state.status === "saved";
  // The last values the server accepted: drafts record changes against these, not against a rejected attempt.
  const [saved, setSaved] = useState({
    at: 0,
    values: initial ?? { ...EMPTY, triggerOptions },
  });
  if (state.status === "saved" && state.values && state.submittedAt !== saved.at) {
    setSaved({ at: state.submittedAt ?? 0, values: state.values });
  }

  useEffect(() => {
    clearDrafts(state.status === "saved" ? undefined : draftKey);
  }, [draftKey, state.status, state.submittedAt]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="date" value={date} />
      {/* Remount after each submission so the fields show what was just sent, even after React resets the form. */}
      <CheckInFields
        key={state.submittedAt ?? 0}
        initial={state.values ?? saved.values}
        saved={saved.values}
        draftKey={draftKey}
        restoreDraft={!state.submittedAt}
      />
      {state.status === "error" && state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      {state.status === "saved" && !pending && (
        <p role="status" className="rounded-lg bg-muted p-3 text-sm">
          Check-in saved. Well done for showing up today.
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Saving…" : isUpdate ? "Update check-in" : "Save check-in"}
      </Button>
    </form>
  );
}

function CheckInFields({
  initial,
  saved,
  draftKey,
  restoreDraft,
}: {
  initial: CheckInFormValues;
  saved: CheckInFormValues;
  draftKey: string;
  restoreDraft: boolean;
}) {
  const [values, setStoredValues] = useState(initial);
  const setValues = (update: SetStateAction<CheckInFormValues>) =>
    setStoredValues((current) => {
      const next = typeof update === "function" ? update(current) : update;
      saveDraft(draftKey, next, saved);
      return next;
    });

  useEffect(() => {
    if (!restoreDraft) return;
    const draft = loadDraft(draftKey, initial);
    if (draft) setStoredValues(draft);
    // Restore once, on first load; later changes come from the member.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = <K extends keyof CheckInFormValues>(key: K, value: CheckInFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const [editingTriggers, setEditingTriggers] = useState(false);

  const [newTrigger, setNewTrigger] = useState("");
  const [triggerError, setTriggerError] = useState("");

  function addTrigger() {
    const label = newTrigger.trim();
    if (!label) return;
    if (values.triggerOptions.some((option) => sameTrigger(option, label))) {
      setTriggerError("That trigger is already on your list.");
      return;
    }
    if (values.triggerOptions.length >= TRIGGER_LIST_MAX) {
      setTriggerError(`You can have up to ${TRIGGER_LIST_MAX} triggers on your list.`);
      return;
    }
    setValues((current) => ({
      ...current,
      triggerOptions: [...current.triggerOptions, label],
      triggers: [...current.triggers, label],
      triggerListEdited: true,
    }));
    setNewTrigger("");
    setTriggerError("");
  }

  function removeTrigger(value: string) {
    setValues((current) => ({
      ...current,
      triggerOptions: current.triggerOptions.filter((option) => option !== value),
      triggers: current.triggers.filter((trigger) => trigger !== value),
      triggerListEdited: true,
    }));
  }

  const chip = cn(choice, "h-9 rounded-full px-3");
  const toggle = (key: "triggers" | "heartIdols", value: string, on: boolean) =>
    set(key, on ? [...values[key], value] : values[key].filter((item) => item !== value));

  return (
    <>
      <Section title="Today">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Did you stay clean today?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["yes", "no"] as const).map((option) => (
              <label key={option} className={cn(choice, "h-11")}>
                <input
                  type="radio"
                  name="clean"
                  value={option}
                  required
                  checked={values.clean === option}
                  onChange={() => set("clean", option)}
                  className="sr-only"
                />
                {option === "yes" ? "Yes" : "No"}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Mood</legend>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {MOODS.map((mood) => (
              <label key={mood.value} className={cn(choice, "h-16 flex-col gap-0.5 px-0.5")}>
                <input
                  type="radio"
                  name="mood"
                  value={mood.value}
                  required
                  checked={values.mood === String(mood.value)}
                  onChange={() => set("mood", String(mood.value))}
                  className="sr-only"
                />
                <span aria-hidden className="text-2xl leading-none">
                  {mood.face}
                </span>
                <span className="text-[0.7rem] leading-tight">{mood.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <Label htmlFor="urgeLevel">Urge level</Label>
            <span aria-hidden className="text-sm font-semibold tabular-nums">
              {values.urgeLevel} / 10
            </span>
          </div>
          <input
            id="urgeLevel"
            name="urgeLevel"
            type="range"
            min={0}
            max={10}
            step={1}
            aria-valuetext={`${values.urgeLevel} out of 10`}
            value={values.urgeLevel}
            onChange={(event) => set("urgeLevel", event.target.value)}
            style={{ "--urge-color": urgeColor(Number(values.urgeLevel)) } as React.CSSProperties}
            className="urge-gauge w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
            <span>None</span>
            <span>Very strong</span>
          </div>
        </div>
      </Section>

      <Section
        title="Triggers"
        hint="Optional"
        action={
          <Button
            type="button"
            variant={editingTriggers ? "default" : "outline"}
            size="sm"
            aria-label={editingTriggers ? "Done editing triggers" : "Edit my triggers"}
            onClick={() => {
              setEditingTriggers(!editingTriggers);
              setTriggerError("");
            }}
          >
            {editingTriggers ? (
              "Done"
            ) : (
              <>
                <Pencil aria-hidden="true" /> Edit
              </>
            )}
          </Button>
        }
      >
        <fieldset className="flex flex-col gap-3">
          <legend className={cn(group, "float-left mb-1 w-full")}>Surface level</legend>
          {editingTriggers && <p className="text-xs text-muted-foreground">Changes apply from today onwards.</p>}
          <input type="hidden" name="triggerList" value={JSON.stringify(values.triggerOptions)} />
          {values.triggerListEdited && <input type="hidden" name="triggerListEdited" value="yes" />}
          <div className="flex flex-wrap gap-2">
            {values.triggerOptions.map((trigger) =>
              editingTriggers ? (
                <span
                  key={trigger}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-input bg-background pr-1 pl-3 text-sm font-medium"
                >
                  {triggerLabel(trigger)}
                  {values.triggers.includes(trigger) && <input type="hidden" name="triggers" value={trigger} />}
                  <button
                    type="button"
                    aria-label={`Remove ${triggerLabel(trigger)}`}
                    onClick={() => removeTrigger(trigger)}
                    className="inline-flex size-7 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </span>
              ) : (
                <label key={trigger} className={chip}>
                  <input
                    type="checkbox"
                    name="triggers"
                    value={trigger}
                    checked={values.triggers.includes(trigger)}
                    onChange={(event) => toggle("triggers", trigger, event.target.checked)}
                    className="sr-only"
                  />
                  {triggerLabel(trigger)}
                </label>
              ),
            )}
            {values.triggerOptions.length === 0 && (
              <p className="text-sm text-muted-foreground">Your trigger list is empty.</p>
            )}
          </div>
          {editingTriggers && (
            <div className="flex flex-col gap-1">
              <div className="flex gap-2">
                <Input
                  aria-label="New trigger"
                  placeholder="Add a trigger"
                  maxLength={TRIGGER_MAX_LENGTH}
                  value={newTrigger}
                  onChange={(event) => setNewTrigger(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addTrigger();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addTrigger}>
                  Add
                </Button>
              </div>
              {triggerError && (
                <p role="alert" className="text-xs text-destructive">
                  {triggerError}
                </p>
              )}
            </div>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3 border-t pt-4">
          <legend className={cn(group, "float-left mb-1 w-full")}>Heart idols</legend>
          {HEART_IDOL_GROUPS.map((idols) => (
            <fieldset key={idols.title} className="flex flex-col gap-2">
              <legend className="mb-2 text-sm">
                <span className="font-medium">{idols.title}</span>{" "}
                <span className="text-muted-foreground">· {idols.description}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {[
                  ...idols.idols,
                  ...idols.retired.filter((idol) => saved.heartIdols.includes(idol.value)),
                ].map((idol) => (
                  <label key={idol.value} className={chip}>
                    <input
                      type="checkbox"
                      name="heartIdols"
                      value={idol.value}
                      checked={values.heartIdols.includes(idol.value)}
                      onChange={(event) => toggle("heartIdols", idol.value, event.target.checked)}
                      className="sr-only"
                    />
                    {idol.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </fieldset>
      </Section>

      <Section title="Journal" hint="Optional">
        <div className="flex flex-col gap-2">
          <Label htmlFor="note" className="gap-1.5">
            <Lock aria-hidden="true" className="size-3.5" /> Private note
          </Label>
          <Textarea
            id="note"
            name="note"
            rows={3}
            maxLength={NOTE_MAX_LENGTH}
            placeholder="Only you can see this."
            value={values.note}
            onChange={(event) => set("note", event.target.value)}
          />
        </div>
      </Section>

      <Section title="Share with partner">
        <div className="flex items-start gap-3">
          <input
            id="shareWithPartner"
            name="shareWithPartner"
            type="checkbox"
            checked={values.shareWithPartner}
            onChange={(event) => set("shareWithPartner", event.target.checked)}
            aria-describedby="share-hint"
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <div className="flex flex-col gap-0.5">
            <Label htmlFor="shareWithPartner" className="leading-snug">
              Share with my accountability partner
            </Label>
            <p id="share-hint" className="text-xs text-muted-foreground">
              Everything except your note.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}

const group = "text-xs font-semibold tracking-wide text-muted-foreground uppercase";

function Section({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-5 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          {title}
          {hint && <span className="ml-2 text-xs font-normal text-muted-foreground">{hint}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
