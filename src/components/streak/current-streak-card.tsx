import { Card, CardContent } from "@/components/ui/card";
import { MILESTONES, formatDate, formatDays, nextMilestone, nextMilestoneMessage, progressToNext, streakMessage } from "@/lib/streak/streak";

export function CurrentStreakCard({ streak, streakStart }: { streak: number; streakStart: string }) {
  const progress = progressToNext(streak);
  const next = nextMilestone(streak);
  const milestoneText =
    next?.days === MILESTONES[0] ? `${formatDays(next.remaining)} to your first milestone.` : nextMilestoneMessage(streak);
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="text-xs text-muted-foreground">Current streak</p>
          <p className="text-4xl font-semibold" data-testid="current-streak">
            {formatDays(streak)}
          </p>
        </div>
        <p className="text-sm">
          {streak === 0 ? "Your new streak starts tomorrow. Today is a check-in away." : streakMessage(streak)}
        </p>
        <div className="flex flex-col gap-1.5">
          <div
            role="progressbar"
            aria-label="Progress to your next milestone"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">{milestoneText}</p>
        </div>
        {streak > 0 && <p className="text-xs text-muted-foreground">Counting from {formatDate(streakStart)}.</p>}
      </CardContent>
    </Card>
  );
}
