import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function RelapseSupport() {
  return (
    <Card data-testid="relapse-support" className="bg-muted/40">
      <CardHeader>
        <CardTitle>
          <h2>Thank you for being honest</h2>
        </CardTitle>
        <CardDescription>
          A hard day doesn&apos;t erase the progress you&apos;ve made, and your recovery journey carries on. Every day
          is a fresh start, and checking in today is a real step forward.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p>
          It can help to reach out to your accountability partner or the community. If you need support right now,
          see{" "}
          <Link href="/help" className="font-medium underline underline-offset-4">
            Get help now
          </Link>
          .
        </p>
        <p role="status" className="font-medium">
          Your new streak starts tomorrow. We&apos;re glad you&apos;re here.
        </p>
      </CardContent>
    </Card>
  );
}
