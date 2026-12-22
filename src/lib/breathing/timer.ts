// Pure logic for the guided breathing timer on /help (4-4-6 pattern for 60 seconds).

export type BreathPhase = "in" | "hold" | "out";

export const PHASES: readonly { id: BreathPhase; label: string; seconds: number }[] = [
  { id: "in", label: "Breathe in", seconds: 4 },
  { id: "hold", label: "Hold", seconds: 4 },
  { id: "out", label: "Breathe out", seconds: 6 },
];

export const CYCLE_SECONDS = PHASES.reduce((sum, p) => sum + p.seconds, 0);
export const TOTAL_SECONDS = 60;

export type TimerState = {
  done: boolean;
  phase: BreathPhase;
  label: string;
  /** Whole seconds left in the current phase (rounded up, never below 1 while running). */
  phaseRemaining: number;
  /** Whole seconds left overall (rounded up). */
  totalRemaining: number;
  /** 0..1 progress through the whole session. */
  progress: number;
  /** 0..1 progress through the current phase. */
  phaseProgress: number;
};

export function getTimerState(elapsedMs: number): TimerState {
  const elapsed = Math.min(Math.max(elapsedMs, 0) / 1000, TOTAL_SECONDS);
  const done = elapsed >= TOTAL_SECONDS;
  const totalRemaining = Math.ceil(TOTAL_SECONDS - elapsed);

  if (done) {
    const last = PHASES[0];
    return {
      done: true,
      phase: last.id,
      label: last.label,
      phaseRemaining: 0,
      totalRemaining: 0,
      progress: 1,
      phaseProgress: 1,
    };
  }

  let t = elapsed % CYCLE_SECONDS;
  for (const p of PHASES) {
    if (t < p.seconds) {
      return {
        done: false,
        phase: p.id,
        label: p.label,
        phaseRemaining: Math.ceil(p.seconds - t),
        totalRemaining,
        progress: elapsed / TOTAL_SECONDS,
        phaseProgress: t / p.seconds,
      };
    }
    t -= p.seconds;
  }
  /* c8 ignore next */
  throw new Error("unreachable");
}

/** 75 -> "1:15", 60 -> "1:00", 0 -> "0:00" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
