import { describe, expect, it } from "vitest";
import {
  beatYourBest,
  beatYourBestMessage,
  collectFalls,
  computeJourney,
  freshStartMessage,
  isFreshStart,
  journeyBadges,
} from "./journey";
import { addDays } from "./streak";

const today = "2026-12-08";
const ago = (days: number) => addDays(today, -days);
const journey = (opts: { start: number; entered?: number | null; checkInFalls?: number[] }) =>
  computeJourney({
    journeyStart: ago(opts.start),
    enteredLastFall: opts.entered == null ? null : ago(opts.entered),
    checkInFalls: (opts.checkInFalls ?? []).map(ago),
    today,
  });

describe("computeJourney", () => {
  it("counts the streak from the journey start when there are no falls", () => {
    const result = journey({ start: 12 });
    expect(result).toMatchObject({ journeyDays: 12, current: 12, best: 12, lastFall: null, totalCleanDays: 12 });
    expect(result.streakStart).toBe(ago(12));
    expect(result.history).toEqual([{ start: ago(12), end: today, length: 12, ongoing: true }]);
  });

  it("starts at zero on the first day", () => {
    const result = journey({ start: 0 });
    expect(result).toMatchObject({ journeyDays: 0, current: 0, best: 0, history: [] });
  });

  it("starts a new streak after a fall today without moving the journey", () => {
    const result = journey({ start: 30, checkInFalls: [0] });
    expect(result).toMatchObject({ journeyDays: 30, current: 0, best: 29, lastFall: today });
    expect(result.streakStart).toBe(addDays(today, 1));
    expect(result.history).toEqual([{ start: ago(30), end: ago(1), length: 29, ongoing: false }]);
  });

  it("counts from the day after a fall yesterday", () => {
    expect(journey({ start: 30, checkInFalls: [1] }).current).toBe(1);
  });

  it("matches the worked example: journey 30, last fall 10 days ago", () => {
    const result = journey({ start: 30, entered: 10 });
    expect(result).toMatchObject({ journeyDays: 30, current: 10, best: 19, totalCleanDays: 29 });
    expect(result.history.map((span) => [span.length, span.ongoing])).toEqual([
      [19, false],
      [10, true],
    ]);
    expect(result.history[1].start).toBe(ago(9));
  });

  it("keeps every streak across several falls, newest last", () => {
    const result = journey({ start: 40, entered: 30, checkInFalls: [20, 5] });
    expect(result.history.map((span) => span.length)).toEqual([9, 9, 14, 5]);
    expect(result.best).toBe(14);
    expect(result.current).toBe(5);
    expect(result.history.at(-1)?.ongoing).toBe(true);
    expect(result.falls).toEqual([ago(30), ago(20), ago(5)]);
  });

  it("raises the best when the current streak beats it", () => {
    const result = journey({ start: 60, entered: 40 });
    expect(result).toMatchObject({ current: 40, best: 40 });
    expect(beatYourBest(result.current, result.best)).toEqual({ kind: "beaten" });
  });

  it("recomputes when the last-fall date is edited", () => {
    expect(journey({ start: 30, entered: 10 }).current).toBe(10);
    expect(journey({ start: 30, entered: 20 }).current).toBe(20);
    expect(journey({ start: 30, entered: null }).current).toBe(30);
  });

  it("lets a later check-in fall win over an earlier entered date", () => {
    const result = journey({ start: 30, entered: 20, checkInFalls: [3] });
    expect(result.lastFall).toBe(ago(3));
    expect(result.current).toBe(3);
  });

  it("drops a fall when a check-in is changed back to clean", () => {
    expect(journey({ start: 30, checkInFalls: [4] }).current).toBe(4);
    expect(journey({ start: 30, checkInFalls: [] }).current).toBe(30);
  });

  it("treats a fall on the journey start day as the start of the first streak", () => {
    const result = journey({ start: 10, entered: 10 });
    expect(result).toMatchObject({ current: 10, best: 10, journeyDays: 10 });
    expect(result.history).toHaveLength(1);
  });

  it("ignores zero-length streaks from consecutive falls", () => {
    const result = journey({ start: 10, checkInFalls: [5, 4, 3] });
    expect(result.history.map((span) => span.length)).toEqual([4, 3]);
    expect(result.current).toBe(3);
  });

  it("ignores falls before the journey start or after today", () => {
    const result = journey({ start: 10, entered: 20, checkInFalls: [-3, 15] });
    expect(result.falls).toEqual([]);
    expect(result.current).toBe(10);
  });

  it("counts duplicate fall dates once", () => {
    expect(journey({ start: 10, entered: 4, checkInFalls: [4, 4] }).falls).toEqual([ago(4)]);
  });
});

describe("collectFalls", () => {
  it("sorts, de-duplicates and bounds the dates", () => {
    expect(collectFalls("2026-01-01", "2026-01-31", "2026-01-10", ["2026-01-05", "2026-01-10", "2025-12-31", "2026-02-01"])).toEqual([
      "2026-01-05",
      "2026-01-10",
    ]);
  });
});

describe("beatYourBest", () => {
  it("counts the days to beat the best, one more than the best", () => {
    expect(beatYourBest(18, 21)).toEqual({ kind: "chasing", remaining: 4 });
    expect(beatYourBestMessage(beatYourBest(18, 21), 21)).toBe("4 days to beat 21");
    expect(beatYourBestMessage(beatYourBest(20, 21), 21)).toBe("2 days to beat 21");
  });

  it("uses the singular for one day", () => {
    expect(beatYourBestMessage({ kind: "chasing", remaining: 1 }, 21)).toBe("1 day to beat 21");
  });

  it("celebrates when the best is reached and hides with no best yet", () => {
    expect(beatYourBest(21, 21)).toEqual({ kind: "beaten" });
    expect(beatYourBest(0, 0)).toEqual({ kind: "none" });
    expect(beatYourBestMessage({ kind: "none" }, 0)).toBe("Your first streak is on its way.");
    expect(beatYourBestMessage({ kind: "beaten" }, 5)).toBe("This is your best streak yet. Keep going!");
  });
});

describe("isFreshStart", () => {
  it("covers a week after a fall", () => {
    expect(isFreshStart(ago(7), today)).toBe(true);
    expect(isFreshStart(ago(8), today)).toBe(false);
    expect(isFreshStart(today, today)).toBe(true);
    expect(isFreshStart(null, today)).toBe(false);
  });

  it("has an encouraging message", () => {
    expect(freshStartMessage(30)).toBe("Your journey is 30 days. A fresh start is part of it.");
    expect(freshStartMessage(1)).toBe("Your journey is 1 day. A fresh start is part of it.");
  });
});

describe("journeyBadges", () => {
  it("marks journey and check-in badges as earned", () => {
    const badges = journeyBadges(200, 8);
    expect(badges.filter((b) => b.earned).map((b) => b.label)).toEqual(["30 days", "6 months", "7 check-ins"]);
    expect(badges.find((b) => b.id === "journey-365")).toMatchObject({ earned: false, remaining: 165 });
    expect(badges.find((b) => b.id === "check-ins-30")).toMatchObject({ earned: false, remaining: 22, unit: "check-in" });
  });

  it("keeps badges after a fall because they use journey days and check-ins", () => {
    const before = journey({ start: 40 });
    const after = journey({ start: 40, checkInFalls: [0] });
    expect(journeyBadges(after.journeyDays, 40)).toEqual(journeyBadges(before.journeyDays, 40));
    expect(journeyBadges(after.journeyDays, 40).find((b) => b.id === "journey-30")?.earned).toBe(true);
  });
});
