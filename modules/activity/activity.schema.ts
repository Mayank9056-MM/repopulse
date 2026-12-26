import { z } from "zod";
import { DAY_PATTERN } from "@/lib/dates";
import { dataStatusSchema, observationSchema } from "@/modules/repo/repo.schema";

/** One row of gold_daily_activity as `query()` returns it. */
export const dailyActivityRowSchema = z.object({
  day: z.string().regex(DAY_PATTERN),
  commits: z.number(),
  authors: z.number(),
  merge_commits: z.number(),
});
export type DailyActivityRow = z.infer<typeof dailyActivityRowSchema>;

export const activityDaySchema = z.object({
  /** UTC day, YYYY-MM-DD. */
  day: z.string().regex(DAY_PATTERN),
  commits: z.number(),
  authors: z.number(),
  mergeCommits: z.number(),
});

export const activitySchema = z.object({
  repo: z.string(),
  status: dataStatusSchema,
  observation: observationSchema,
  totals: z.object({
    commits: z.number(),
    activeDays: z.number(),
    authors: z.number(),
    lastCommitAt: z.string().nullable(),
  }),
  /** Ascending, one entry per observed day (zero commits = real inactivity). */
  days: z.array(activityDaySchema),
  lastIngestedAt: z.string(),
});
export type ActivityDto = z.infer<typeof activitySchema>;