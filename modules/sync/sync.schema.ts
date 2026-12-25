import { z } from "zod";

export const syncStatusSchema = z.enum(["queued", "running", "succeeded", "failed", "cancelled"]);

/**
 * Why a run failed, as far as the browser may know. The notebooks raise exceptions whose
 * text starts with one of these codes; anything unrecognised becomes PIPELINE_FAILED.
 */
export const syncFailureCodeSchema = z.enum(["REPO_NOT_FOUND", "GITHUB_RATE_LIMITED", "PIPELINE_FAILED"]);
export type SyncFailureCode = z.infer<typeof syncFailureCodeSchema>;

/** Safe-for-browser view of a pipeline run. No workspace URLs, no raw error text. */
export const syncRunSchema = z.object({
  runId: z.string(),
  status: syncStatusSchema,
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  /** One entry per notebook task (bronze, silver, gold), showing its latest attempt. */
  stages: z.array(z.object({ key: z.string(), status: syncStatusSchema })),
  /** Set only when status is "failed". */
  failureCode: syncFailureCodeSchema.nullable(),
  /** Human-readable text for failed or cancelled runs. */
  message: z.string().nullable(),
});

export type SyncRunDto = z.infer<typeof syncRunSchema>;