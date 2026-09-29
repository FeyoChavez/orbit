import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="font-mono text-xs text-muted-foreground">404</p>
      <h1 className="text-[15px] font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="max-w-sm text-[13px] text-muted-foreground">
        The link may be broken, or the page may have been moved.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-2">
        <Link href="/issues">Go to issues</Link>
      </Button>
    </main>
  );
}
