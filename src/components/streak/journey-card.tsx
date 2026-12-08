import { Sprout } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatDays } from "@/lib/streak/streak";

export function JourneyCard({
  journeyDays,
  totalCleanDays,
  totalCheckIns,
}: {
  journeyDays: number;
  totalCleanDays: number;
  totalCheckIns: number;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <Sprout className="mt-1 size-6 text-primary" aria-hidden />
          <div>
            <p className="text-xs text-muted-foreground">Your recovery journey</p>
            <p className="text-3xl font-semibold" data-testid="journey-days">
              {formatDays(journeyDays)}
            </p>
            <p className="text-sm">{journeyDays === 0 ? "Day one. Welcome." : "Every day here counts."}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs text-muted-foreground">Clean days</dt>
            <dd className="text-xl font-semibold" data-testid="total-clean-days">
              {totalCleanDays}
            </dd>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs text-muted-foreground">Check-ins</dt>
            <dd className="text-xl font-semibold" data-testid="total-check-ins">
              {totalCheckIns}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
