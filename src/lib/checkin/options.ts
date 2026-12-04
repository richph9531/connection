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

export const TRIGGER_VALUES = TRIGGERS.map((trigger) => trigger.value) as [
  Trigger,
  ...Trigger[],
];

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
  return values.filter(
    (value, index) =>
      values.findIndex((other) => sameTrigger(other, value)) === index,
  );
}

/** The trigger list to offer: the member's saved list (or the defaults), plus anything already chosen today. */
export function triggerOptionsFor(
  saved: string[] | null | undefined,
  selected: string[] = [],
): string[] {
  const list = saved ?? DEFAULT_TRIGGER_LIST;
  return [
    ...list,
    ...selected.filter(
      (value) => !list.some((option) => sameTrigger(option, value)),
    ),
  ];
}

export const HEART_IDOL_GROUPS = [
  {
    title: "Hurting-heart drivers",
    description:
      "Anger, fear, self-pity or discontentment pushing you to seek relief or escape.",
    idols: [
      { value: "anger", label: "Anger" },
      { value: "fear", label: "Fear" },
      { value: "self_pity", label: "Self-pity" },
      { value: "discontentment", label: "Discontentment" },
    ],
  },
  {
    title: "Hungering-heart drivers",
    description:
      "Cravings for comfort, power, control, flattery, status, pleasure or self-reward.",
    idols: [
      { value: "comfort", label: "Comfort" },
      { value: "power", label: "Power" },
      { value: "control", label: "Control" },
      { value: "flattery", label: "Flattery" },
      { value: "status", label: "Status" },
      { value: "pleasure", label: "Pleasure" },
      { value: "self_reward", label: "Self-reward" },
    ],
  },
] as const;

export type HeartIdol =
  (typeof HEART_IDOL_GROUPS)[number]["idols"][number]["value"];

export const HEART_IDOLS: readonly { value: HeartIdol; label: string }[] =
  HEART_IDOL_GROUPS.flatMap(
    (group): readonly { value: HeartIdol; label: string }[] => group.idols,
  );

export const HEART_IDOL_VALUES = HEART_IDOLS.map((idol) => idol.value) as [
  HeartIdol,
  ...HeartIdol[],
];

export function heartIdolLabel(value: string): string {
  return HEART_IDOLS.find((idol) => idol.value === value)?.label ?? value;
}

export const NOTE_MAX_LENGTH = 5000;
