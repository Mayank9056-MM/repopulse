import { toIsoString } from "@/lib/dates";
import type { ObservationDto, RepoSummaryDto, RepoSummaryRow } from "./repo.schema";

const GITHUB_URL = /^https:\/\/github\.com\//;

export function mapObservation(row: RepoSummaryRow): ObservationDto {
  return {
    windowDays: row.window_days,
    windowStart: toIsoString(row.window_start),
    windowEnd: toIsoString(row.window_end),
    observedStart: row.observed_start,
    observedDays: row.observed_days,
  };
}

export function mapRepoSummary(row: RepoSummaryRow): RepoSummaryDto {
  return {
    repo: row.repo,
    fullName: row.full_name ?? row.repo,
    description: row.description,
    // belt and braces: a link in the UI must never be javascript: or another origin
    url: row.html_url && GITHUB_URL.test(row.html_url) ? row.html_url : null,
    language: row.language,
    stars: row.stars,
    forks: row.forks,
    watchers: row.watchers,
    openIssuesAndPrs: row.open_issues_and_prs,
    defaultBranch: row.default_branch,
    archived: row.archived ?? false,
    createdAt: row.repo_created_at ? toIsoString(row.repo_created_at) : null,
    observation: mapObservation(row),
    activity: {
      status: row.activity_data_status,
      commitsInWindow: row.commits_in_window,
      activeDays: row.active_days,
      authorsInWindow: row.authors_in_window,
      lastCommitAt: row.last_commit_at ? toIsoString(row.last_commit_at) : null,
    },
    health: {
      version: row.health_score_version,
      score: row.health_score,
      verdict: row.health_verdict,
      factors:
        row.health_score !== null &&
        row.health_recency_score !== null &&
        row.health_consistency_score !== null &&
        row.health_volume_score !== null &&
        row.health_contributors_score !== null
          ? {
              recency: row.health_recency_score,
              consistency: row.health_consistency_score,
              volume: row.health_volume_score,
              contributors: row.health_contributors_score,
            }
          : null,
    },
    lastIngestedAt: toIsoString(row.last_ingested_at),
  };
}