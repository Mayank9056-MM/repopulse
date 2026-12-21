import { z } from "zod";

export const syncStatusSchema = z.enum(["queued", "running", "succeeded", "failed", "cancelled"]);

/** Safe-for-browser view of a pipeline run. No workspace URLs, no raw error text. */
export const syncRunSchema = z.object({
  runId: z.string(),
  status: syncStatusSchema,
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  /** One entry per notebook task (bronze, silver, gold) once the job defines them. */
  stages: z.array(z.object({ key: z.string(), status: syncStatusSchema })),
  /** Set only when the run failed or was cancelled. */
  message: z.string().nullable(),
});

export type SyncRunDto = z.infer<typeof syncRunSchema>;