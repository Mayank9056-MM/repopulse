import { DatabricksError, type JobRun } from "@/lib/databricks/client";
import type { ActionErrorCode } from "@/lib/action-result";
import type { SyncRunDto } from "./sync.schema";

/** JobRun -> browser-safe DTO. Raw Databricks messages and URLs never leave the server. */
export function mapRunToDto(run: JobRun): SyncRunDto {
  return {
    runId: run.runId,
    status: run.status,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    stages: run.tasks.map((task) => ({ key: task.key, status: task.status })),
    message:
      run.status === "failed"
        ? "The sync failed. Check that the repository exists and is public, then try again."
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