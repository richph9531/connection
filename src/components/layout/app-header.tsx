"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { refreshNavAlerts } from "@/app/(app)/nav-actions";
import { BrandMark } from "@/components/layout/brand-mark";
import { LinkPending, Spinner } from "@/components/layout/link-pending";
import { Button } from "@/components/ui/button";
import { dottedHrefs, type NavAlerts, sectionFor } from "@/lib/nav/alerts";
import type { NavItem } from "@/lib/routes";
import { cn } from "@/lib/utils";

function NewDot() {
  return (
    <>
      <span aria-hidden="true" data-testid="new-dot" className="size-2 shrink-0 rounded-full bg-red-600" />
      <span className="sr-only">, new</span>
    </>
  );
}

export function AppHeader({
  items,
  account,
  alerts: initialAlerts,
}: {
  items: NavItem[];
  account: React.ReactNode;
  alerts: NavAlerts;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [alerts, setAlerts] = useState(initialAlerts);
  const firstLoad = useRef(true);
  useEffect(() => {
    const skip = firstLoad.current && !sectionFor(pathname);
    firstLoad.current = false;
    if (skip) return;
    let current = true;
    refreshNavAlerts(pathname)
      .then((next) => current && setAlerts(next))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [pathname]);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const activeHref = pendingHref ?? items.find((item) => pathname.startsWith(item.href))?.href;
  const dotted = dottedHrefs(alerts, pathname).filter((href) => items.some((item) => item.href === href));
  return (
    <header
      className="sticky top-2 z-40 flex max-h-[calc(100dvh-1rem)] flex-wrap items-center gap-x-2 gap-y-3 overflow-y-auto rounded-2xl bg-card/95 p-3 shadow-sm ring-1 ring-border backdrop-blur"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        menuButton.current?.focus();
      }}
    >
      <Link
        href="/checkin"
        onClick={() => setOpen(false)}
        className="flex shrink-0 items-center gap-2 text-lg font-semibold text-primary"
      >
        <BrandMark />
        Connection
      </Link>
      <Button
        ref={menuButton}
        type="button"
        variant="ghost"
        size="sm"
        className="order-2 ml-auto sm:hidden"
        aria-expanded={open}
        aria-controls="main-menu"
        onClick={() => setOpen(!open)}
      >
        {pendingHref ? <Spinner /> : open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        Menu
        {pendingHref && <span className="sr-only">, loading</span>}
        {dotted.length > 0 && <NewDot />}
      </Button>
      <nav
        id="main-menu"
        aria-label="Main"
        className={cn("order-3 w-full flex-col gap-1 sm:flex sm:flex-row sm:overflow-x-auto", open ? "flex" : "hidden")}
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            aria-current={pathname.startsWith(item.href) ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary",
              item.href === activeHref && "bg-primary text-primary-foreground hover:bg-primary",
            )}
          >
            {item.label}
            {dotted.includes(item.href) && <NewDot />}
            <LinkPending
              onChange={(pending) =>
                setPendingHref((current) => (pending ? item.href : current === item.href ? null : current))
              }
            />
          </Link>
        ))}
      </nav>
      <div
        className={cn(
          "order-4 w-full min-w-0 items-center justify-between gap-2 border-t pt-3 text-sm text-muted-foreground",
          "sm:order-2 sm:ml-auto sm:flex sm:w-auto sm:border-0 sm:pt-0",
          open ? "flex" : "hidden",
        )}
      >
        {account}
      </div>
    </header>
  );
}
