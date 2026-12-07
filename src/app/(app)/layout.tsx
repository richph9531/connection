import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { toNavAlerts } from "@/lib/nav/alerts";
import { requireProfile } from "@/lib/profile";
import { navItemsFor } from "@/lib/routes";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile();
  const { data: alerts } = await supabase.rpc("nav_alerts").maybeSingle();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-4">
      <AppHeader
        items={navItemsFor(profile.role)}
        alerts={toNavAlerts(alerts)}
        account={
          <>
            <span data-testid="display-name" className="truncate">
              {profile.display_name}
            </span>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Log out
              </Button>
            </form>
          </>
        }
      />
      <main>{children}</main>
    </div>
  );
}
