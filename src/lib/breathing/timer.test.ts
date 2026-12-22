import { describe, expect, it } from "vitest";
import { CYCLE_SECONDS, formatClock, getTimerState, PHASES, TOTAL_SECONDS } from "./timer";

describe("breathing timer", () => {
  it("uses a 4-4-6 pattern", () => {
    expect(PHASES.map((p) => p.seconds)).toEqual([4, 4, 6]);
    expect(CYCLE_SECONDS).toBe(14);
    expect(TOTAL_SECONDS).toBe(60);
  });

  it("starts on breathe in with a full minute left", () => {
    const s = getTimerState(0);
    expect(s).toMatchObject({ phase: "in", label: "Breathe in", phaseRemaining: 4, totalRemaining: 60, done: false });
  });

  it("moves through the phases at the right moments", () => {
    expect(getTimerState(3999).phase).toBe("in");
    expect(getTimerState(4000).phase).toBe("hold");
    expect(getTimerState(7999).phase).toBe("hold");
    expect(getTimerState(8000).phase).toBe("out");
    expect(getTimerState(13999).phase).toBe("out");
    expect(getTimerState(14000).phase).toBe("in");
  });

  it("counts seconds left in the phase and overall", () => {
    const s = getTimerState(9500);
    expect(s.phase).toBe("out");
    expect(s.phaseRemaining).toBe(5);
    expect(s.totalRemaining).toBe(51);
  });

  it("repeats the cycle and finishes at 60 seconds", () => {
    expect(getTimerState(56_000).phase).toBe("in");
    expect(getTimerState(59_999)).toMatchObject({ done: false, totalRemaining: 1 });
    expect(getTimerState(60_000)).toMatchObject({ done: true, totalRemaining: 0, progress: 1 });
    expect(getTimerState(90_000).done).toBe(true);
  });

  it("clamps negative elapsed time", () => {
    expect(getTimerState(-50).totalRemaining).toBe(60);
  });

  it("formats the clock", () => {
    expect(formatClock(60)).toBe("1:00");
    expect(formatClock(59)).toBe("0:59");
    expect(formatClock(5)).toBe("0:05");
    expect(formatClock(0)).toBe("0:00");
  });
});
