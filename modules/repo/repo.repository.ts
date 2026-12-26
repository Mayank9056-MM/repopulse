import "server-only";
import { query } from "@/lib/databricks/client";
import { repoSummaryRowSchema, type RepoSummaryRow } from "./repo.schema";

// Explicit columns (never SELECT *): the SQL file is the contract and this list is its reader.
// Nothing user-controlled is ever interpolated into SQL; values go through named parameters.
export const SUMMARY_COLUMNS = `
  repo, full_name, description, html_url, language, stars, forks, watchers, open_issues_and_prs,
  default_branch, archived, repo_created_at, window_days, window_start, window_end, observed_start,
  observed_days, commits_in_window, active_days, authors_in_window, last_commit_at,
  activity_data_status, health_score, health_verdict, health_recency_score,
  health_consistency_score, health_volume_score, health_contributors_score,
  health_score_version, last_ingested_at`;

export async function fetchRepoSummary(repoKey: string): Promise<RepoSummaryRow | null> {
  const rows = await query(
    `SELECT ${SUMMARY_COLUMNS} FROM gold_repo_summary WHERE repo = :repo`,
    repoSummaryRowSchema,
    { params: { repo: repoKey }, rowLimit: 1, allowTruncated: true },
  );
  return rows[0] ?? null;
}

/** Most recently synced repositories first. */
export async function fetchTrackedRepos(max = 50): Promise<RepoSummaryRow[]> {
  return query(
    `SELECT ${SUMMARY_COLUMNS} FROM gold_repo_summary ORDER BY last_ingested_at DESC`,
    repoSummaryRowSchema,
    { rowLimit: max, allowTruncated: true },
  );
}