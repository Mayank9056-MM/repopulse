"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { syncRunSchema, type SyncRunDto } from "./sync.schema";

const POLL_MS = 3_000;
const MAX_POLLS = 200; // ~10 minutes, then stop even if Databricks still says "running"
const TERMINAL = new Set<SyncRunDto["status"]>(["succeeded", "failed", "cancelled"]);

async function fetchSyncStatus(repo: string, runId: string, signal: AbortSignal): Promise<SyncRunDto> {
  const [owner, name] = repo.split("/").map(encodeURIComponent);
  const res = await fetch(`/api/repos/${owner}/${name}/sync-status?runId=${encodeURIComponent(runId)}`, {
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Sync status request failed (${res.status})`);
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
      return query.state.dataUpdateCount >= MAX_POLLS ? false : POLL_MS;
    },
    retry: 2,
  });
}