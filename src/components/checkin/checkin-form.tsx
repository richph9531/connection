"use client";

import { Pencil, X } from "lucide-react";
import { type SetStateAction, useActionState, useEffect, useState } from "react";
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

type State = { status?: "saved" | "error"; message?: string; values?: CheckInFormValues; submittedAt?: number };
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
  const [saved, setSaved] = useState({ at: 0, values: initial ?? { ...EMPTY, triggerOptions } });
  if (state.status === "saved" && state.values && state.submittedAt !== saved.at) {
    setSaved({ at: state.submittedAt ?? 0, values: state.values });
  }

  useEffect(() => {
    clearDrafts(state.status === "saved" ? undefined : draftKey);
  }, [draftKey, state.status, state.submittedAt]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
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
          Check-in saved. Thank you for showing up for yourself today.
        </p>
      )}
      <Button type="submit" size="lg" className="h-11 text-base" disabled={pending}>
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

  return (
    <>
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
        <legend className="mb-2 text-sm font-medium">How is your mood?</legend>
        <div className="grid grid-cols-5 gap-1.5">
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

      <div className="flex flex-col gap-2">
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
          className="h-8 w-full accent-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
          <span>0 · none</span>
          <span>10 · very strong</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">Any triggers today?</h2>
        <p className="text-xs text-muted-foreground">Choose any that apply, or none.</p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Surface Level</legend>
        <div className="flex items-center justify-between gap-2">
          <span aria-hidden="true" className="text-sm font-semibold">
            Surface Level
          </span>
          <Button
            type="button"
            variant={editingTriggers ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setEditingTriggers(!editingTriggers);
              setTriggerError("");
            }}
          >
            {editingTriggers ? (
              "Done"
            ) : (
              <>
                <Pencil aria-hidden="true" /> Edit my triggers
              </>
            )}
          </Button>
        </div>
        {editingTriggers && (
          <p className="text-xs text-muted-foreground">
            Add or remove triggers. Changes are saved with this check-in and stay for the days after.
          </p>
        )}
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
              <label key={trigger} className={cn(choice, "h-9 rounded-full px-3")}>
                <input
                  type="checkbox"
                  name="triggers"
                  value={trigger}
                  checked={values.triggers.includes(trigger)}
                  onChange={(event) =>
                    set(
                      "triggers",
                      event.target.checked
                        ? [...values.triggers, trigger]
                        : values.triggers.filter((value) => value !== trigger),
                    )
                  }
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

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Heart Idols</legend>
        {HEART_IDOL_GROUPS.map((group) => (
          <fieldset key={group.title} className="flex flex-col gap-2">
            <legend className="text-sm font-medium">{group.title}</legend>
            <p className="text-xs text-muted-foreground">{group.description}</p>
            <div className="flex flex-wrap gap-2">
              {group.idols.map((idol) => (
                <label key={idol.value} className={cn(choice, "h-9 rounded-full px-3")}>
                  <input
                    type="checkbox"
                    name="heartIdols"
                    value={idol.value}
                    checked={values.heartIdols.includes(idol.value)}
                    onChange={(event) =>
                      set(
                        "heartIdols",
                        event.target.checked
                          ? [...values.heartIdols, idol.value]
                          : values.heartIdols.filter((value) => value !== idol.value),
                      )
                    }
                    className="sr-only"
                  />
                  {idol.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="note">Private journal note (optional)</Label>
        <Textarea
          id="note"
          name="note"
          rows={4}
          maxLength={NOTE_MAX_LENGTH}
          value={values.note}
          onChange={(event) => set("note", event.target.value)}
          aria-describedby="note-hint"
        />
        <p id="note-hint" className="text-xs text-muted-foreground">
          Only you can see this. It is never shared, not even with your partner.
        </p>
      </div>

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
        <div className="flex flex-col gap-1">
          <Label htmlFor="shareWithPartner" className="leading-snug">
            Share this check-in with my accountability partner
          </Label>
          <p id="share-hint" className="text-xs text-muted-foreground">
            Your partner sees whether you stayed clean, your mood, urge level, triggers and heart idols. Never your note.
          </p>
        </div>
      </div>
    </>
  );
}
