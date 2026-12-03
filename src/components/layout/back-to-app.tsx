import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackToApp() {
  return (
    <Link
      href="/"
      className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Back to Connection
    </Link>
  );
}
