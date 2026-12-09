import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, plural } from "@/lib/moderation/format";
import type { HistoryItem } from "@/lib/moderation/queries";

export function ReportHistory({ items, timeZone }: { items: HistoryItem[]; timeZone: string }) {
  if (!items.length) {
    return (
      <p className="rounded-lg bg-muted p-4 text-sm" data-testid="no-history">
        No reports have been decided yet.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="Report history">
      {items.map((item) => (
        <li key={`${item.kind}:${item.id}:${item.outcome}`}>
          <Card size="sm" data-testid="history-item">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <span>
                  {item.kind === "post" ? "Post" : "Comment"} by {item.authorName}
                </span>
                <Badge variant={item.outcome === "accepted" ? "default" : "secondary"}>
                  {item.outcome === "accepted" ? "Report accepted" : "Report rejected"}
                </Badge>
                <Badge variant="outline">{plural(item.reportIds.length, "report")}</Badge>
                {item.removedAt && <Badge variant="outline">Currently removed</Badge>}
                {item.deleted && <Badge variant="outline">Deleted by author</Badge>}
              </CardTitle>
              <CardDescription>First reported {formatDate(item.firstReportedAt, timeZone)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <blockquote className="whitespace-pre-wrap break-words rounded-md border-l-4 border-muted-foreground/30 bg-muted/50 p-3">
                {item.body ?? "The author deleted this after it was reported."}
              </blockquote>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Why members reported it</p>
                <ul className="mt-1 list-disc pl-5">
                  {item.reasons.map((reason, index) => (
                    <li key={index} className="break-words">
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
