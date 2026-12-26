"use client";

import { CheckIcon, CircleIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";
import { refreshRepoAction } from "../sync.actions";
import { useSyncStatus } from "../sync.hooks";
import type { SyncRunDto } from "../sync.schema";

// keys match the task names of the Databricks job
const STAGES = [
  ["bronze_ingestion", "Collect data from GitHub"],
  ["silver_transformation", "Clean the data"],
  ["gold_analytics", "Calculate metrics"],
] as const;

const TEXT: Record<SyncRunDto["status"], string> = {
  queued: "Waiting", running: "Running", succeeded: "Done", failed: "Failed", cancelled: "Skipped",
};

function StageIcon({ status }: { status: SyncRunDto["status"] }) {
  if (status === "running") return <Spinner />;
  if (status === "succeeded") return <CheckIcon className="size-4 text-primary" />;
  if (status === "failed") return <XIcon className="size-4 text-destructive" />;
  return <CircleIcon className="size-4 text-muted-foreground" />;
}

export function SyncProgress({ repo, runId }: { repo: string; runId: string }) {
  const router = useRouter();
  const { data, isError } = useSyncStatus(repo, runId);
  const [slow, setSlow] = useState(false);
  const status = data?.status;
  const stopped = status === "failed" || status === "cancelled";

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10 * 60 * 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status !== "succeeded") return;
    let active = true;
    // drop ?run so this component unmounts and the fresh data renders
    void refreshRepoAction(repo)
      .catch((error) => {
        // sync-status already triggered background invalidation via revalidateTag
        console.error("[sync] failed to refresh repo cache", error);
      })
      .finally(() => {
        if (active) router.replace(`/repos/${repo}`);
      });
    return () => {
      active = false;
    };
  }, [status, repo, router]);

  return (
    <section aria-label="Sync progress" className="flex flex-col gap-3">
      <ol className="divide-y rounded-lg border" aria-live="polite">
        {STAGES.map(([key, label]) => {
          const stage = data?.stages.find((s) => s.key === key)?.status ?? "queued";
          return (
            <li key={key} className="flex items-center gap-3 p-3 text-sm">
              <StageIcon status={stage} />
              <span className="flex-1">{label}</span>
              <span className="text-muted-foreground">{TEXT[stage]}</span>
            </li>
          );
        })}
      </ol>
      {isError && !stopped && (
        <Alert variant="destructive">
          <AlertTitle>Status unavailable</AlertTitle>
          <AlertDescription>Reload the page to check again.</AlertDescription>
        </Alert>
      )}
      {slow && !stopped && status !== "succeeded" && (
        <Alert>
          <AlertTitle>This is taking longer than expected</AlertTitle>
          <AlertDescription>Reload the page to check again.</AlertDescription>
        </Alert>
      )}
      {stopped && (
        <>
          <Alert variant="destructive">
            <AlertTitle>Sync stopped</AlertTitle>
            <AlertDescription>{data?.message}</AlertDescription>
          </Alert>
          <AddRepoForm defaultValue={repo} />
        </>
      )}
    </section>
  );
}
