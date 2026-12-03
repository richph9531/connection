import Link from "next/link";
import { AppNav } from "@/components/layout/app-nav";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/profile";
import { navItemsFor } from "@/lib/routes";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-4">
      <header className="flex flex-col gap-3 rounded-2xl bg-card/70 p-3 shadow-sm ring-1 ring-border backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <Link href="/checkin" className="flex shrink-0 items-center gap-2 text-lg font-semibold text-primary">
            <BrandMark />
            Connection
          </Link>
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <span data-testid="display-name" className="truncate">{profile.display_name}</span>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Log out
              </Button>
            </form>
          </div>
        </div>
        <AppNav items={navItemsFor(profile.role)} />
      </header>
      <main>{children}</main>
    </div>
  );
}
