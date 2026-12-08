"use client";

import { useEffect, useRef } from "react";
import { Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StreakSpan } from "@/lib/streak/journey";
import { formatDate, formatDays } from "@/lib/streak/streak";

function describe(span: StreakSpan): string {
  return span.ongoing
    ? `${formatDate(span.start)} to now: ${formatDays(span.length)} (current)`
    : `${formatDate(span.start)} to ${formatDate(span.end)}: ${formatDays(span.length)}`;
}

/** Past and current streaks as bars, oldest first so the newest is on the right. */
export function StreakHistory({ history, best }: { history: StreakSpan[]; best: number }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [history.length]);

  const longest = Math.max(1, ...history.map((span) => span.length));
  const bestIndex = history.findIndex((span) => span.length === best);

  return (
    <Card data-testid="streak-history">
      <CardHeader>
        <CardTitle>
          <h2>Streak history</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {history.length === 0 ? (
          <p className="text-sm">Your streaks will appear here as the days add up.</p>
        ) : (
          <>
            <div
              ref={scroller}
              role="region"
              tabIndex={0}
              aria-label="Streak history, scrolls sideways"
              className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="flex w-max items-end gap-2 px-1" aria-hidden>
                {history.map((span, index) => (
                  <div key={span.start} className="flex w-9 flex-col items-center gap-1">
                    <span className="flex h-4 items-center text-[11px] font-medium text-primary">
                      {index === bestIndex && <Award className="size-3.5" aria-hidden />}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        className={`w-full rounded-t-md ${span.ongoing ? "bg-primary ring-2 ring-primary/30" : "bg-primary/70"}`}
                        style={{ height: `${Math.max(4, Math.round((span.length / longest) * 100))}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium">{span.length}</span>
                    <span className="h-3 text-[10px] leading-3 text-muted-foreground">
                      {span.ongoing ? "now" : index === bestIndex ? "Best" : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {history.length === 1 && history[0].ongoing && (
              <p className="text-sm">Your first streak is still going. Past streaks will appear here.</p>
            )}
            <ol className="flex flex-col gap-1 text-xs text-muted-foreground" aria-label="Streaks, oldest first">
              {history.map((span) => (
                <li key={span.start}>{describe(span)}</li>
              ))}
            </ol>
          </>
        )}
      </CardContent>
    </Card>
  );
}
