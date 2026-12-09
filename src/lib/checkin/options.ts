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

// Six options (an even number) so there is no neutral middle to pick.
export const MOODS = [
  { value: 1, face: "😞", label: "Very low" },
  { value: 2, face: "🙁", label: "Low" },
  { value: 3, face: "😕", label: "A bit low" },
  { value: 4, face: "🙂", label: "Fairly good" },
  { value: 5, face: "😊", label: "Good" },
  { value: 6, face: "😄", label: "Great" },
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
    title: "Hurting heart",
    description: "seeking relief or escape",
    idols: [
      { value: "anger", label: "Anger" },
      { value: "fear", label: "Fear" },
      { value: "self_pity", label: "Self-pity" },
      { value: "discontentment", label: "Discontentment" },
    ],
    retired: [],
  },
  {
    title: "Hungering heart",
    description: "craving comfort or reward",
    idols: [
      { value: "self_reward", label: "Self-reward" },
      { value: "flattery", label: "Flattery" },
      { value: "power", label: "Power/Control" },
      { value: "comfort", label: "Comfort" },
    ],
    // No longer offered, but past and today's check-ins may have recorded them.
    retired: [
      { value: "control", label: "Control" },
      { value: "status", label: "Status" },
      { value: "pleasure", label: "Pleasure" },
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

const RETIRED_HEART_IDOLS: readonly { value: string; label: string }[] = HEART_IDOL_GROUPS.flatMap(
  (group): readonly { value: string; label: string }[] => group.retired,
);

/** Every value a check-in may hold: the current idols plus retired ones kept by earlier check-ins. */
export const STORED_HEART_IDOL_VALUES = [...HEART_IDOL_VALUES, ...RETIRED_HEART_IDOLS.map((idol) => idol.value)] as [
  string,
  ...string[],
];

export function heartIdolLabel(value: string): string {
  return [...HEART_IDOLS, ...RETIRED_HEART_IDOLS].find((idol) => idol.value === value)?.label ?? value;
}

export const NOTE_MAX_LENGTH = 5000;
