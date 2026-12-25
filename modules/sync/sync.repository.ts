import "server-only";
import { createHash } from "node:crypto";
import { OBSERVATION_WINDOW_DAYS } from "@/lib/constants";
import { getRun, getRunOutput, startJob, type JobRun } from "@/lib/databricks/client";
import type { RepoRef } from "@/modules/repo/repo.validation";

const IDEMPOTENCY_BUCKET_MS = 10 * 60 * 1000;

/**
 * Same repo within the same 10-minute bucket -> same key, so a double click or a
 * retry cannot start two runs (when Databricks honours idempotency_token).
 * Hashed to stay under the 64-character limit.
 */
function idempotencyKey(repoKey: string): string {
  const bucket = Math.floor(Date.now() / IDEMPOTENCY_BUCKET_MS);
  return createHash("sha256").update(`${repoKey}:${bucket}`).digest("hex").slice(0, 48);
}

/** Starts the pipeline job for one repository. The notebooks read `repo` and `window_days`. */
export async function startSyncRun(repo: RepoRef): Promise<{ runId: string }> {
  return startJob(
    { repo: repo.key, window_days: String(OBSERVATION_WINDOW_DAYS) },
    { idempotencyKey: idempotencyKey(repo.key) },
  );
}

export type SyncRunSnapshot = {
  run: JobRun;
  /** Raw notebook error of the failed task. Server-side only: classify it, never send it. */
  failureReason: string | null;
};

/** Current state of a run; for a failed run, also the failed task's error text. */
export async function getSyncRun(runId: string): Promise<SyncRunSnapshot> {
  const run = await getRun(runId);
  if (run.status !== "failed") return { run, failureReason: null };

  const failedTask = run.tasks.find((task) => task.status === "failed");
  if (!failedTask) return { run, failureReason: null };

  try {
    const output = await getRunOutput(failedTask.runId);
    return { run, failureReason: output.error };
  } catch {
    // the run status is still useful without the reason
    return { run, failureReason: null };
  }
}