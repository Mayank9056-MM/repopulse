import "server-only";
import { createHash } from "node:crypto";
import { OBSERVATION_WINDOW_DAYS } from "@/lib/constants";
import { getRun, getRunOutput, startJob, type JobRun } from "@/lib/databricks/client";
import type { RepoRef } from "@/modules/repo/repo.validation";

/**
 * Hash repo key + caller-provided request UUID into a <=64 char Databricks idempotency token.
 * Retrying after a failed run supplies a new requestId so Databricks starts a fresh run instead
 * of returning the previously failed run from a wall-clock bucket.
 */
function idempotencyKey(repoKey: string, requestId: string): string {
  return createHash("sha256").update(`${repoKey}:${requestId}`).digest("hex").slice(0, 48);
}

/** Starts the pipeline job for one repository. The notebooks read `repo` and `window_days`. */
export async function startSyncRun(repo: RepoRef, requestId?: string): Promise<{ runId: string }> {
  return startJob(
    { repo: repo.key, window_days: String(OBSERVATION_WINDOW_DAYS) },
    requestId ? { idempotencyKey: idempotencyKey(repo.key, requestId) } : undefined,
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