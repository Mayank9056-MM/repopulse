"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StateView } from "@/components/shared/state-view";
import { Button } from "@/components/ui/button";

export default function ReposError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[repos] failed to render segment", error);
  }, [error]);

  return (
    <StateView
      illustration="error"
      bordered={false}
      title="Couldn’t load repositories"
      description="The analytics warehouse may still be starting or temporarily unavailable. Wait a moment and try again."
    >
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={() => retry()} className="h-10 bg-primary px-4 text-primary-foreground">
          Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong/60 bg-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          Back home
        </Link>
      </div>
    </StateView>
  );
}
