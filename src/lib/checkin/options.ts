export const TRIGGERS = [
  { value: "stress", label: "Stress" },
  { value: "boredom", label: "Boredom" },
  { value: "loneliness", label: "Loneliness" },
  { value: "tiredness", label: "Tiredness" },
  { value: "late_night_phone", label: "Late-night phone" },
  { value: "conflict", label: "Conflict" },
  { value: "other", label: "Other" },
] as const;

export type Trigger = (typeof TRIGGERS)[number]["value"];

export const TRIGGER_VALUES = TRIGGERS.map((trigger) => trigger.value) as [Trigger, ...Trigger[]];

export const DEFAULT_TRIGGER_LIST: string[] = [...TRIGGER_VALUES];
export const TRIGGER_MAX_LENGTH = 40;
export const TRIGGER_LIST_MAX = 30;

export const MOODS = [
  { value: 1, face: "😞", label: "Very low" },
  { value: 2, face: "🙁", label: "Low" },
  { value: 3, face: "😐", label: "Okay" },
  { value: 4, face: "🙂", label: "Good" },
  { value: 5, face: "😄", label: "Great" },
] as const;

export function moodFor(value: number) {
  return MOODS.find((mood) => mood.value === value);
}

export function triggerLabel(value: string): string {
  return TRIGGERS.find((trigger) => trigger.value === value)?.label ?? value;
}

/** True when two triggers show the same label, ignoring capital letters. */
export function sameTrigger(a: string, b: string): boolean {
  return triggerLabel(a).toLowerCase() === triggerLabel(b).toLowerCase();
}

export function uniqueTriggers(values: string[]): string[] {
  return values.filter((value, index) => values.findIndex((other) => sameTrigger(other, value)) === index);
}

/** The trigger list to offer: the member's saved list (or the defaults), plus anything already chosen today. */
export function triggerOptionsFor(saved: string[] | null | undefined, selected: string[] = []): string[] {
  const list = saved ?? DEFAULT_TRIGGER_LIST;
  return [...list, ...selected.filter((value) => !list.some((option) => sameTrigger(option, value)))];
}

export const NOTE_MAX_LENGTH = 5000;
