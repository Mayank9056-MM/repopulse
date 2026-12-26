import { toIsoString } from "@/lib/dates";
import { mapObservation } from "@/modules/repo/repo.mapper";
import type { RepoSummaryRow } from "@/modules/repo/repo.schema";
import type { ActivityDto, DailyActivityRow } from "./activity.schema";

/**
 * Combine the repo summary (window + status) with the daily rows. Everything shown comes
 * from Gold; nothing is recalculated here, only renamed and checked.
 */
export function mapActivity(summary: RepoSummaryRow, rows: DailyActivityRow[]): ActivityDto {
  // The pipeline replaces the two Gold tables one after the other. A reader that lands between
  // the two writes would pair a new daily series with an old summary: refuse instead of showing it.
  if (rows.length !== summary.observed_days) {
    throw new Error(
      `Gold tables are mid-update for ${summary.repo}: ${rows.length} daily rows vs ${summary.observed_days} observed days`,
    );
  }

  return {
    repo: summary.repo,
    status: summary.activity_data_status,
    observation: mapObservation(summary),
    totals: {
      commits: summary.commits_in_window,
      activeDays: summary.active_days,
      authors: summary.authors_in_window,
      lastCommitAt: summary.last_commit_at ? toIsoString(summary.last_commit_at) : null,
    },
    days: rows
      .map((r) => ({ day: r.day, commits: r.commits, authors: r.authors, mergeCommits: r.merge_commits }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    lastIngestedAt: toIsoString(summary.last_ingested_at),
  };
}