export const queryKeys = {
  sync: {
    run: (repo: string, runId: string | null) => ["sync", "run", repo, runId] as const,
  },
};