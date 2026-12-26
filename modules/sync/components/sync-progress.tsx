"use client";

import { CheckCircle2Icon, CircleIcon, ClockIcon, XCircleIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";
import { refreshRepoAction } from "../sync.actions";
import { SyncStatusError, useSyncStatus } from "../sync.hooks";
import type { SyncRunDto } from "../sync.schema";

// Keys match the task names of the Databricks job.
const STAGES = [
  ["bronze_ingestion", "Bronze · Ingest GitHub data", "Fetch repository metadata and default-branch commits."],
  ["silver_transformation", "Silver · Clean & normalize", "Deduplicate SHAs, enforce UTC timestamps, and validate schema."],
  ["gold_analytics", "Gold · Compute analytics", "Aggregate daily activity, observation bounds, and Health Score v1."],
] as const;

const TEXT: Record<SyncRunDto["status"], string> = {
  queued: "Waiting",
  running: "Running",
  succeeded: "Done",
  failed: "Failed",
  cancelled: "Skipped",
};

function StageIcon({ status }: { status: SyncRunDto["status"] }) {
  if (status === "running") {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-emerald-accent/50 bg-emerald-accent/10 text-emerald-accent">
        <Spinner className="size-3.5" />
      </span>
    );
  }
  if (status === "succeeded") {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-emerald-accent/40 bg-emerald-accent/10 text-emerald-accent">
        <CheckCircle2Icon className="size-4" aria-hidden="true" />
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-destructive/40 bg-destructive/10 text-destructive">
        <XCircleIcon className="size-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-elevated text-muted-foreground">
      <CircleIcon className="size-3.5" aria-hidden="true" />
    </span>
  );
}

export function SyncProgress({ repo, runId }: { repo: string; runId: string }) {
  const router = useRouter();
  const { data, error, isError } = useSyncStatus(repo, runId);
  const [slow, setSlow] = useState(false);
  const status = data?.status;
  const stopped = status === "failed" || status === "cancelled";
  const notFound = isError && error instanceof SyncStatusError && error.status === 404;

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10 * 60 * 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status !== "succeeded") return;
    let active = true;
    // Drop ?run so this component unmounts and the fresh data renders.
    void refreshRepoAction(repo)
      .catch((err) => {
        // sync-status already triggered background invalidation via revalidateTag.
        console.error("[sync] failed to refresh repo cache", err);
      })
      .finally(() => {
        if (active) router.replace(`/repos/${repo}`);
      });
    return () => {
      active = false;
    };
  }, [status, repo, router]);

  return (
    <Card className="rp-fade-up gap-0 border-border bg-card py-0" aria-label="Sync progress">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/80 px-6 py-5">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
            {status === "succeeded" ? (
              "Sync complete — loading dashboard"
            ) : stopped ? (
              "Synchronization stopped"
            ) : notFound ? (
              "Sync run not found"
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-emerald-accent motion-safe:animate-pulse"
                />
                Synchronizing repository
              </>
            )}
          </CardTitle>
          <CardDescription className="text-[13px] text-muted-foreground">
            Run <span className="font-mono text-xs text-foreground">{runId}</span> · Cold starts typically take 1–3 minutes.
          </CardDescription>
        </div>
        {(status === "succeeded" || stopped || notFound) && (
          <Image
            src={
              status === "succeeded"
                ? "/repopulse-brand/illustrations/sync-success.svg"
                : "/repopulse-brand/illustrations/sync-error.svg"
            }
            alt=""
            width={88}
            height={66}
            className="hidden h-auto w-20 shrink-0 sm:block"
          />
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4 px-6 py-5">
        {!notFound && (
          <ol className="flex flex-col divide-y divide-border/80" aria-live="polite">
            {STAGES.map(([key, label, desc]) => {
              const stage = data?.stages.find((s) => s.key === key)?.status ?? "queued";
              return (
                <li key={key} className="flex items-center gap-3.5 py-3.5 text-sm first:pt-0 last:pb-0">
                  <StageIcon status={stage} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-xs font-medium",
                      stage === "running" || stage === "succeeded"
                        ? "text-emerald-accent"
                        : stage === "failed"
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {TEXT[stage]}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {notFound && (
          <div className="flex flex-col gap-4">
            <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
              <AlertTitle>This sync run could not be found</AlertTitle>
              <AlertDescription>
                The run ID does not match this repository or is no longer available. Start a fresh
                sync below or return to the{" "}
                <Link href={`/repos/${repo}`} className="underline underline-offset-4">
                  repository overview
                </Link>
                .
              </AlertDescription>
            </Alert>
            <AddRepoForm defaultValue={repo} submitLabel="Start new sync" compact hideLabel />
          </div>
        )}

        {isError && !notFound && !stopped && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertTitle>Status temporarily unavailable</AlertTitle>
            <AlertDescription>
              We couldn&apos;t reach the sync status endpoint. Wait a moment and reload the page to
              check again.
            </AlertDescription>
          </Alert>
        )}

        {slow && !stopped && !notFound && status !== "succeeded" && (
          <Alert className="border-warning/40 bg-warning/5">
            <ClockIcon className="size-4 text-warning" aria-hidden="true" />
            <AlertTitle>This is taking longer than expected</AlertTitle>
            <AlertDescription>
              Databricks may still be processing a large repository. Reload the page to check the
              latest status.
            </AlertDescription>
          </Alert>
        )}

        {stopped && (
          <div className="flex flex-col gap-4">
            <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
              <AlertTitle>Sync stopped</AlertTitle>
              <AlertDescription>
                {data?.message ?? "The sync did not complete. Please try again."}
              </AlertDescription>
            </Alert>
            <AddRepoForm defaultValue={repo} submitLabel="Retry sync" compact hideLabel />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
