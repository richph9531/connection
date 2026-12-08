import { Award } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { beatYourBest, beatYourBestMessage } from "@/lib/streak/journey";
import { formatDays } from "@/lib/streak/streak";

export function BestStreakCard({ current, best }: { current: number; best: number }) {
  const state = beatYourBest(current, best);
  const message = beatYourBestMessage(state, best);
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <Award className="mt-1 size-6 text-primary" aria-hidden />
          <div>
            <p className="text-xs text-muted-foreground">Personal best</p>
            <p className="text-2xl font-semibold" data-testid="best-streak">
              {formatDays(best)}
            </p>
          </div>
        </div>
        {state.kind !== "none" && (
          <div className="flex flex-col gap-1.5" data-testid="beat-best">
            <div
              role="progressbar"
              aria-label="Progress toward beating your best streak"
              aria-valuemin={0}
              aria-valuemax={best + 1}
              aria-valuenow={Math.min(current, best + 1)}
              aria-valuetext={`${current} of ${best} days`}
              className="h-3 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary motion-reduce:transition-none"
                style={{ width: `${state.kind === "beaten" ? 100 : Math.round((current / (best + 1)) * 100)}%` }}
              />
            </div>
            <p className="text-sm">{message}</p>
          </div>
        )}
        {state.kind === "none" && <p className="text-sm">{message}</p>}
      </CardContent>
    </Card>
  );
}
