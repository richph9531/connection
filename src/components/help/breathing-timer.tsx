"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatClock, getTimerState, PHASES, TOTAL_SECONDS } from "@/lib/breathing/timer";

type Status = "idle" | "running" | "paused" | "done";

const TICK_MS = 100;
const BTN = "h-12 min-w-28 px-5 text-base";

export function BreathingTimer() {
  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0); // performance.now() minus elapsed at (re)start

  useEffect(() => {
    if (status !== "running") return;
    startedAt.current = performance.now() - elapsed;
    const id = setInterval(() => {
      const next = performance.now() - startedAt.current;
      if (next >= TOTAL_SECONDS * 1000) {
        setElapsed(TOTAL_SECONDS * 1000);
        setStatus("done");
      } else {
        setElapsed(next);
      }
    }, TICK_MS);
    return () => clearInterval(id);
    // elapsed is deliberately read only when (re)starting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const s = getTimerState(elapsed);
  const active = status === "running" || status === "paused";
  const paused = status === "paused";
  const restScale = 0.7;
  const target = s.phase === "out" ? restScale : 1;
  // While paused, freeze the circle at its current size instead of letting it finish the transition.
  const frozen = s.phase === "in" ? restScale + 0.3 * s.phaseProgress : s.phase === "out" ? 1 - 0.3 * s.phaseProgress : 1;
  const scale = status === "idle" || status === "done" ? restScale : paused ? frozen : target;
  const phaseSeconds = PHASES.find((p) => p.id === s.phase)?.seconds ?? 4;
  const duration = paused ? 0 : active && s.phase !== "hold" ? phaseSeconds : 0.4;

  // Announced politely, and only when the phase (or run state) changes, never every second.
  const announcement =
    status === "running" ? s.label : status === "paused" ? "Paused" : status === "done" ? "Well done. Timer complete." : "";

  const start = () => {
    setElapsed(0);
    setStatus("running");
  };

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border bg-card p-4 text-center">
      <h3 className="text-base font-semibold">One-minute breathing</h3>

      <div
        aria-hidden="true"
        className="flex size-48 items-center justify-center"
        data-testid="breathing-visual"
      >
        <div
          data-testid="breathing-circle"
          className="size-48 rounded-full border-2 border-primary/40 bg-chart-1/40 transition-transform ease-in-out [transition-duration:var(--breath-duration)] motion-reduce:transition-none"
          style={{ transform: `scale(${scale})`, "--breath-duration": `${duration}s` } as React.CSSProperties}
        />
      </div>

      {status === "done" ? (
        <p className="text-lg font-medium">Well done — you rode out a full minute.</p>
      ) : status === "idle" ? (
        <p className="text-sm text-muted-foreground">
          Breathe in for 4, hold for 4, out for 6. We&apos;ll guide you for one minute.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-2xl font-semibold" data-testid="breathing-phase">
            {s.label}
          </p>
          <p className="text-sm">
            <span data-testid="breathing-phase-seconds">{s.phaseRemaining}</span>
            <span className="sr-only"> seconds left in this step.</span>
            <span aria-hidden="true">s left in this step</span>
          </p>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        <span className="sr-only">Time remaining: </span>
        <span data-testid="breathing-remaining">{formatClock(status === "idle" ? TOTAL_SECONDS : s.totalRemaining)}</span>
      </p>

      <div
        className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted"
        aria-hidden="true"
      >
        <div className="h-full bg-primary" style={{ width: `${(status === "idle" ? 0 : s.progress) * 100}%` }} />
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {status === "idle" && (
          <Button className={BTN} onClick={start}>
            Start
          </Button>
        )}
        {status === "running" && (
          <Button className={BTN} variant="secondary" onClick={() => setStatus("paused")}>
            Pause
          </Button>
        )}
        {status === "paused" && (
          <Button className={BTN} onClick={() => setStatus("running")}>
            Resume
          </Button>
        )}
        {active && (
          <Button
            className={BTN}
            variant="outline"
            onClick={() => {
              setStatus("idle");
              setElapsed(0);
            }}
          >
            Reset
          </Button>
        )}
        {status === "done" && (
          <Button className={BTN} onClick={start}>
            Go again
          </Button>
        )}
      </div>

      <ul className="w-full list-disc space-y-2 border-t pt-4 pl-5 text-left text-sm">
        <li>Change your surroundings: step outside or be around other people.</li>
        <li>Send a short message to your accountability partner, a friend or your STOP group.</li>
        <li>Urges rise and fall like a wave. You can ride this one out.</li>
      </ul>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
