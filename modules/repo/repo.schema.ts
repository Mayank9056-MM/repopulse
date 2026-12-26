import { z } from "zod";
import { DAY_PATTERN } from "@/lib/dates";
import { MAX_REPO_INPUT_LENGTH, parseRepoInput } from "./repo.validation";

/**
 * One schema for the browser form (zodResolver) and the server action.
 * The rule messages come from repo.validation.ts, so they cannot drift apart.
 */
export const addRepoInputSchema = z.object({
  input: z
    .string()
    .trim()
    .min(1, "Enter a GitHub repository URL or owner/name.")
    .max(MAX_REPO_INPUT_LENGTH, "That input is too long.")
    .superRefine((value, ctx) => {
      const result = parseRepoInput(value);
      if (!result.ok) ctx.addIssue({ code: "custom", message: result.message });
    }),
  /** Per-attempt UUID so retries after failure launch a new run while duplicate submits stay idempotent. */
  requestId: z.uuid().optional(),
});

export type AddRepoInput = z.infer<typeof addRepoInputSchema>;

/** What the browser receives after a sync starts. */
export type AddRepoResult = {
  /** Canonical "owner/name". Navigate to /repos/<repo>. */
  repo: string;
  /** Poll this for pipeline progress. */
  runId: string;
};

/* -------------------------------------------------------------------------- */
/*  Gold -> app. The row schema mirrors databricks/sql/create_tables.sql.      */
/* -------------------------------------------------------------------------- */

export const dataStatusSchema = z.enum(["ok", "partial", "insufficient"]);
export type DataStatus = z.infer<typeof dataStatusSchema>;

/** One row of gold_repo_summary as `query()` returns it (BIGINT/INT -> number, DATE/TIMESTAMP -> string). */
export const repoSummaryRowSchema = z.object({
  repo: z.string(),
  full_name: z.string().nullable(),
  description: z.string().nullable(),
  html_url: z.string().nullable(),
  language: z.string().nullable(),
  stars: z.number().nullable(),
  forks: z.number().nullable(),
  watchers: z.number().nullable(),
  open_issues_and_prs: z.number().nullable(),
  default_branch: z.string().nullable(),
  archived: z.boolean().nullable(),
  repo_created_at: z.string().nullable(),
  window_days: z.number(),
  window_start: z.string(),
  window_end: z.string(),
  observed_start: z.string().regex(DAY_PATTERN),
  observed_days: z.number(),
  commits_in_window: z.number(),
  active_days: z.number(),
  authors_in_window: z.number(),
  last_commit_at: z.string().nullable(),
  activity_data_status: dataStatusSchema,
  last_ingested_at: z.string(),
});
export type RepoSummaryRow = z.infer<typeof repoSummaryRowSchema>;

/** The period the numbers cover. Always shown next to them in the UI. */
export const observationSchema = z.object({
  windowDays: z.number(),
  windowStart: z.string(),
  windowEnd: z.string(),
  /** First UTC day (YYYY-MM-DD) with trustworthy data. Earlier days are unknown, not zero. */
  observedStart: z.string().regex(DAY_PATTERN),
  observedDays: z.number(),
});
export type ObservationDto = z.infer<typeof observationSchema>;

export const repoSummarySchema = z.object({
  /** Canonical lowercase "owner/name". */
  repo: z.string(),
  /** GitHub's own casing, e.g. "vercel/next.js". */
  fullName: z.string(),
  description: z.string().nullable(),
  /** Only ever an https://github.com/ URL, otherwise null. */
  url: z.string().nullable(),
  language: z.string().nullable(),
  stars: z.number().nullable(),
  forks: z.number().nullable(),
  watchers: z.number().nullable(),
  /** GitHub counts open pull requests in this number. */
  openIssuesAndPrs: z.number().nullable(),
  defaultBranch: z.string().nullable(),
  archived: z.boolean(),
  createdAt: z.string().nullable(),
  observation: observationSchema,
  activity: z.object({
    status: dataStatusSchema,
    commitsInWindow: z.number(),
    activeDays: z.number(),
    authorsInWindow: z.number(),
    lastCommitAt: z.string().nullable(),
  }),
  /** Data freshness: when the pipeline last finished for this repo. */
  lastIngestedAt: z.string(),
});
export type RepoSummaryDto = z.infer<typeof repoSummarySchema>;