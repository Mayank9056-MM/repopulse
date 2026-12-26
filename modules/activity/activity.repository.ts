import "server-only";
import { query } from "@/lib/databricks/client";
import { dailyActivityRowSchema, type DailyActivityRow } from "./activity.schema";

const MAX_DAYS = 400; // window_days is capped at 365 by the pipeline

export async function fetchDailyActivity(repoKey: string): Promise<DailyActivityRow[]> {
  return query(
    "SELECT day, commits, authors, merge_commits FROM gold_daily_activity WHERE repo = :repo ORDER BY day",
    dailyActivityRowSchema,
    { params: { repo: repoKey }, rowLimit: MAX_DAYS },
  );
}