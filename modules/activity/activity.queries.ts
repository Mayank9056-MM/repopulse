import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { repoTag } from "@/lib/cache-tags";
import { fetchRepoSummary } from "@/modules/repo/repo.repository";
import { assertRepoKey } from "@/modules/repo/repo.validation";
import { fetchDailyActivity } from "./activity.repository";
import { mapActivity } from "./activity.mapper";
import type { ActivityDto } from "./activity.schema";

/** Uncached composition. Returns null when the repo has never been synced. */
export async function loadActivity(repoKey: string): Promise<ActivityDto | null> {
  const key = assertRepoKey(repoKey);
  const [summary, rows] = await Promise.all([fetchRepoSummary(key), fetchDailyActivity(key)]);
  return summary ? mapActivity(summary, rows) : null;
}

export async function getActivity(repoKey: string): Promise<ActivityDto | null> {
  "use cache";
  const key = assertRepoKey(repoKey);
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag(repoTag(key));
  return loadActivity(key);
}