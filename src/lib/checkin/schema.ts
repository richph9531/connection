import { z } from "zod";
import {
  DEFAULT_TRIGGER_LIST,
  NOTE_MAX_LENGTH,
  sameTrigger,
  STORED_HEART_IDOL_VALUES,
  TRIGGER_LIST_MAX,
  TRIGGER_MAX_LENGTH,
  uniqueTriggers,
} from "./options";

const triggerText = z
  .string()
  .trim()
  .min(1, "Triggers can't be empty.")
  .max(TRIGGER_MAX_LENGTH, `Triggers can be up to ${TRIGGER_MAX_LENGTH} characters.`);

export const checkInSchema = z.object({
  clean: z.enum(["yes", "no"], "Please choose whether you stayed clean today.").transform((value) => value === "yes"),
  mood: z.coerce
    .number("Please choose a mood.")
    .int("Please choose a mood.")
    .min(1, "Please choose a mood.")
    .max(5, "Please choose a mood."),
  urgeLevel: z.coerce
    .number("Please choose an urge level.")
    .int("Please choose an urge level.")
    .min(0, "Urge level goes from 0 to 10.")
    .max(10, "Urge level goes from 0 to 10."),
  triggers: z.array(triggerText).transform(uniqueTriggers),
  triggerOptions: z
    .array(triggerText)
    .max(TRIGGER_LIST_MAX, `You can have up to ${TRIGGER_LIST_MAX} triggers on your list.`)
    .transform(uniqueTriggers),
  triggerListEdited: z.boolean(),
  heartIdols: z
    .array(z.enum(STORED_HEART_IDOL_VALUES, "Please choose heart idols from the list."))
    .transform((values) => [...new Set(values)]),
  note: z
    .string()
    .max(NOTE_MAX_LENGTH, `Notes can be up to ${NOTE_MAX_LENGTH} characters.`)
    .transform((value) => value.trim() || null),
  shareWithPartner: z.boolean(),
}).refine(
  (data) => data.triggers.every((value) => data.triggerOptions.some((option) => sameTrigger(option, value))),
  { message: "Please choose triggers from your list.", path: ["triggers"] },
);

export type CheckInInput = z.output<typeof checkInSchema>;

/** Reads the raw check-in form fields so they can be validated and echoed back on error. */
export function readCheckInForm(formData: FormData) {
  return {
    clean: String(formData.get("clean") ?? ""),
    mood: String(formData.get("mood") ?? ""),
    urgeLevel: String(formData.get("urgeLevel") ?? ""),
    triggers: formData.getAll("triggers").map(String),
    triggerOptions: readTriggerList(formData.get("triggerList")),
    triggerListEdited: formData.get("triggerListEdited") === "yes",
    heartIdols: formData.getAll("heartIdols").map(String),
    note: String(formData.get("note") ?? ""),
    shareWithPartner: formData.get("shareWithPartner") === "on",
  };
}

/** The member's edited trigger list arrives as JSON; a form without it keeps the defaults. */
function readTriggerList(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string") return DEFAULT_TRIGGER_LIST;
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.map(String) : DEFAULT_TRIGGER_LIST;
  } catch {
    return DEFAULT_TRIGGER_LIST;
  }
}

export type CheckInFormValues = ReturnType<typeof readCheckInForm>;

export function parseCheckInForm(formData: FormData) {
  const values = readCheckInForm(formData);
  return {
    values,
    result: checkInSchema.safeParse({ ...values, mood: values.mood || undefined, urgeLevel: values.urgeLevel || undefined }),
  };
}
