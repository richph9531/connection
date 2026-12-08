import { MILESTONES, addDays, daysBetween, formatDays } from "./streak";

/**
 * Recovery journey and streak maths. Streaks are derived, never stored:
 *   falls    = the member-entered last-fall date plus every "not clean" check-in date,
 *              ignoring dates before the journey start or after today
 *   anchors  = the journey start and every fall; a streak runs from one anchor to the day
 *              before the next (the last one runs to today); streaks of zero days are dropped
 * The SQL function partner_recovery() must give the same numbers.
 */

export type StreakSpan = { start: string; end: string; length: number; ongoing: boolean };

export type Journey = {
  journeyStart: string;
  journeyDays: number;
  /** Every fall inside the journey, oldest first, without duplicates. */
  falls: string[];
  lastFall: string | null;
  /** The first day of the current streak (the day after the last fall, or the journey start). */
  streakStart: string;
  current: number;
  best: number;
  /** Streaks with at least one day, oldest first (newest last). */
  history: StreakSpan[];
  totalCleanDays: number;
};

export function collectFalls(
  journeyStart: string,
  today: string,
  enteredLastFall: string | null,
  checkInFalls: readonly string[],
): string[] {
  const dates = enteredLastFall ? [enteredLastFall, ...checkInFalls] : [...checkInFalls];
  return [...new Set(dates.filter((date) => date >= journeyStart && date <= today))].sort();
}

export function computeJourney(input: {
  journeyStart: string;
  enteredLastFall: string | null;
  checkInFalls: readonly string[];
  today: string;
}): Journey {
  const { journeyStart, today } = input;
  const falls = collectFalls(journeyStart, today, input.enteredLastFall, input.checkInFalls);
  const anchors = [...new Set([journeyStart, ...falls])];

  const spans = anchors.map((anchor, index): StreakSpan => {
    const next = anchors[index + 1];
    const start = index === 0 && anchor === journeyStart ? journeyStart : addDays(anchor, 1);
    if (next === undefined) {
      return { start, end: today, length: Math.max(0, daysBetween(anchor, today)), ongoing: true };
    }
    return { start, end: addDays(next, -1), length: Math.max(0, daysBetween(anchor, next) - 1), ongoing: false };
  });

  const lastFall = falls.at(-1) ?? null;
  const current = spans.at(-1)?.length ?? 0;
  const history = spans.filter((span) => span.length > 0);
  return {
    journeyStart,
    journeyDays: Math.max(0, daysBetween(journeyStart, today)),
    falls,
    lastFall,
    streakStart: lastFall ? addDays(lastFall, 1) : journeyStart,
    current,
    best: Math.max(0, ...spans.map((span) => span.length)),
    history,
    totalCleanDays: spans.reduce((sum, span) => sum + span.length, 0),
  };
}

export type BeatYourBest =
  | { kind: "none" }
  | { kind: "beaten" }
  | { kind: "chasing"; remaining: number };

/** Progress towards beating the personal best. Needs `remaining` days: one more than the best. */
export function beatYourBest(current: number, best: number): BeatYourBest {
  if (best <= 0) return { kind: "none" };
  if (current >= best) return { kind: "beaten" };
  return { kind: "chasing", remaining: best - current + 1 };
}

export function beatYourBestMessage(state: BeatYourBest, best: number): string {
  if (state.kind === "none") return "Your first streak is on its way.";
  if (state.kind === "beaten") return "This is your best streak yet. Keep going!";
  return `${formatDays(state.remaining)} to beat ${best}`;
}

export const FRESH_START_DAYS = 7;

/** True for a week after a fall, when the page leads with the journey and the best streak. */
export function isFreshStart(lastFall: string | null, today: string): boolean {
  return lastFall !== null && daysBetween(lastFall, today) <= FRESH_START_DAYS;
}

export function freshStartMessage(journeyDays: number): string {
  return `Your journey is ${formatDays(journeyDays)}. A fresh start is part of it.`;
}

export type Badge = {
  id: string;
  group: "journey" | "check-ins";
  label: string;
  earned: boolean;
  /** How many more days or check-ins are needed; 0 once earned. */
  remaining: number;
  unit: "day" | "check-in";
};

const JOURNEY_BADGES = [
  { days: MILESTONES[3], label: "30 days" },
  { days: MILESTONES[6], label: "6 months" },
  { days: MILESTONES[7], label: "1 year" },
] as const;

const CHECK_IN_BADGES = [7, 30, 100] as const;

/** Badges depend only on the journey length and total check-ins, which never go down, so a fall never removes one. */
export function journeyBadges(journeyDays: number, checkInCount: number): Badge[] {
  return [
    ...JOURNEY_BADGES.map(
      ({ days, label }): Badge => ({
        id: `journey-${days}`,
        group: "journey",
        label,
        earned: journeyDays >= days,
        remaining: Math.max(0, days - journeyDays),
        unit: "day",
      }),
    ),
    ...CHECK_IN_BADGES.map(
      (count): Badge => ({
        id: `check-ins-${count}`,
        group: "check-ins",
        label: `${count} check-ins`,
        earned: checkInCount >= count,
        remaining: Math.max(0, count - checkInCount),
        unit: "check-in",
      }),
    ),
  ];
}
