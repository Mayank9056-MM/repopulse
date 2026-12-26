"use client";

import Link from "next/link";
import { useEffect } from "react";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { StateView } from "@/components/shared/state-view";
import { Button } from "@/components/ui/button";

export default function GlobalAppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[app] unhandled route error", error);
  }, [error]);

  return (
    <div className="flex min-h-full flex-col bg-background">
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-16 sm:px-6"
      >
        <StateView
          illustration="error"
          bordered={false}
          title="Something went wrong"
          description="RepoPulse couldn’t complete this request right now. Please try again or return to a safe page."
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={() => retry()} className="h-10 bg-primary px-4 text-primary-foreground">
              Try again
            </Button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong/60 bg-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring"
            >
              Return home
            </Link>
          </div>
        </StateView>
      </main>
      <SiteFooter />
    </div>
  );
}
