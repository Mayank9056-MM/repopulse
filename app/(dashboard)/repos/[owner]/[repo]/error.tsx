"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export default function RepoError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[repo] failed to render segment", error);
  }, [error]);

  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Couldn’t load this data</EmptyTitle>
        <EmptyDescription>The analytics warehouse may still be starting. Wait a moment, then try again.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button onClick={() => retry()}>Try again</Button></EmptyContent>
    </Empty>
  );
}
