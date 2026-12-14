import { Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-full bg-blue-700 text-white shadow-sm",
        className,
      )}
    >
      <Sprout className="size-[60%]" />
    </span>
  );
}
