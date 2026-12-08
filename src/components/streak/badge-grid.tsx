import { Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Badge } from "@/lib/streak/journey";
import { cn } from "@/lib/utils";

function remainingText(badge: Badge): string {
  const unit = badge.unit === "day" ? "day" : "check-in";
  return `${badge.remaining} more ${unit}${badge.remaining === 1 ? "" : "s"}`;
}

export function BadgeGrid({ badges }: { badges: Badge[] }) {
  return (
    <Card data-testid="badges">
      <CardHeader>
        <CardTitle>
          <h2>Badges</h2>
        </CardTitle>
        <p className="text-sm text-muted-foreground">Badges stay with you, always.</p>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Badges">
          {badges.map((badge) => (
            <li
              key={badge.id}
              data-badge={badge.id}
              data-earned={badge.earned}
              className={cn(
                "flex flex-col gap-0.5 rounded-lg border p-3",
                badge.earned
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-dashed text-muted-foreground",
              )}
            >
              <span className="flex items-center gap-1 text-sm font-semibold">
                {badge.earned && <Check className="size-4" aria-hidden />}
                {badge.label}
              </span>
              <span className="text-xs">
                {badge.earned ? "Earned" : remainingText(badge)}
                <span className="sr-only">{badge.earned ? "" : ", not earned yet"}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
