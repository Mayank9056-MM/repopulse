import { DatabricksError, type JobRun } from "@/lib/databricks/client";
import type { ActionErrorCode } from "@/lib/action-result";
import type { SyncFailureCode, SyncRunDto } from "./sync.schema";

const FAILURE_MESSAGES: Record<SyncFailureCode, string> = {
  REPO_NOT_FOUND: "We couldn't find that repository on GitHub. Check the spelling and make sure it is public.",
  GITHUB_RATE_LIMITED: "GitHub's rate limit was reached. Please try again in a few minutes.",
  PIPELINE_FAILED: "The sync failed. Please try again in a moment.",
};

// Codes the notebooks put at the start of their exception text (see the notebooks' PipelineError).
const KNOWN_FAILURE_CODES = ["REPO_NOT_FOUND", "GITHUB_RATE_LIMITED"] as const;

export function classifyFailure(reason: string | null): SyncFailureCode {
  if (reason) {
    for (const code of KNOWN_FAILURE_CODES) {
      if (reason.includes(code)) return code;
    }
  }
  return "PIPELINE_FAILED";
}

/** JobRun -> browser-safe DTO. Raw Databricks messages and URLs never leave the server. */
export function mapRunToDto(run: JobRun, failureReason: string | null = null): SyncRunDto {
  const failureCode = run.status === "failed" ? classifyFailure(failureReason) : null;
  return {
    runId: run.runId,
    status: run.status,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    stages: run.tasks.map((task) => ({ key: task.key, status: task.status })),
    failureCode,
    message: failureCode
      ? FAILURE_MESSAGES[failureCode]
      : run.status === "cancelled"
        ? "The sync was cancelled."
        : null,
  };
}

/** Logs the real cause on the server and returns a message that is safe to show. */
export function toSyncStartError(error: unknown): { code: ActionErrorCode; message: string } {
  if (error instanceof DatabricksError) {
    console.error("[sync] could not start run", {
      kind: error.kind,
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return {
      code: "SYNC_UNAVAILABLE",
      message: "The analytics service is unavailable right now. Please try again in a minute.",
    };
  }

  console.error("[sync] unexpected error while starting run", error);
  return { code: "INTERNAL", message: "Something went wrong on our side. Please try again." };
}