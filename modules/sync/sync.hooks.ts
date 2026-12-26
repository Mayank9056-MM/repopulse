"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { syncRunSchema, type SyncRunDto } from "./sync.schema";

const POLL_MS = 3_000;
const MAX_POLLS = 200; // ~10 minutes, then stop even if Databricks still says "running"
const MAX_ERROR_POLLS = 10; // stop hammering a failing endpoint after 10 failed poll cycles
const TERMINAL = new Set<SyncRunDto["status"]>(["succeeded", "failed", "cancelled"]);
const NON_RETRYABLE_STATUSES = new Set([400, 404]);

export class SyncStatusError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Sync status request failed (${status})`);
    this.name = "SyncStatusError";
    this.status = status;
  }
}

function isNonRetryableError(error: unknown): boolean {
  return error instanceof SyncStatusError && NON_RETRYABLE_STATUSES.has(error.status);
}

async function fetchSyncStatus(repo: string, runId: string, signal: AbortSignal): Promise<SyncRunDto> {
  const [owner, name] = repo.split("/").map(encodeURIComponent);
  const res = await fetch(`/api/repos/${owner}/${name}/sync-status?runId=${encodeURIComponent(runId)}`, {
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new SyncStatusError(res.status);
  return syncRunSchema.parse(await res.json());
}

/**
 * Polls the pipeline run until it reaches a final state.
 * `repo` is the canonical "owner/name" returned by addRepoAction. Pass runId = null to stay idle.
 */
export function useSyncStatus(repo: string, runId: string | null) {
  return useQuery({
    queryKey: queryKeys.sync.run(repo, runId),
    enabled: runId !== null,
    queryFn: ({ signal }) => fetchSyncStatus(repo, runId as string, signal),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && TERMINAL.has(data.status)) return false;
      if (isNonRetryableError(query.state.error)) return false;
      if (query.state.errorUpdateCount >= MAX_ERROR_POLLS) return false;
      return query.state.dataUpdateCount + query.state.errorUpdateCount >= MAX_POLLS ? false : POLL_MS;
    },
    retry: (failureCount, error) => !isNonRetryableError(error) && failureCount < 1,
  });
}