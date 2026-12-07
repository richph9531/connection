"use client";

import { Loader2 } from "lucide-react";
import { useLinkStatus } from "next/link";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden="true" data-testid="spinner" className={cn("size-4 shrink-0 animate-spin", className)} />;
}

/** Spins inside a `<Link>` while its page is loading, and reports that to `onChange`. */
export function LinkPending({ onChange }: { onChange?: (pending: boolean) => void }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    onChange?.(pending);
  }, [pending, onChange]);
  return pending ? <Spinner className="size-3.5" /> : null;
}
