"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StateView } from "@/components/shared/state-view";
import { Button } from "@/components/ui/button";

export default function RepoError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[repo] failed to render segment", error);
  }, [error]);

  return (
    <StateView
      illustration="error"
      bordered={false}
      title="Couldn’t load repository data"
      description="The analytics warehouse may still be starting or temporarily unavailable. Wait a moment, then try again."
    >
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={() => retry()} className="h-10 bg-primary px-4 text-primary-foreground">
          Try again
        </Button>
        <Link
          href="/repos"
          className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong/60 bg-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          Back to Repositories
        </Link>
      </div>
    </StateView>
  );
}
