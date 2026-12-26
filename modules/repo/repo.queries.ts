import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { REPOS_TAG, repoTag } from "@/lib/cache-tags";
import { mapRepoSummary } from "./repo.mapper";
import { fetchRepoSummary, fetchTrackedRepos } from "./repo.repository";
import type { RepoSummaryDto } from "./repo.schema";
import { assertRepoKey } from "./repo.validation";

/** Uncached composition (repository + mapper). Exported so it can be tested without Next. */
export async function loadRepoOverview(repoKey: string): Promise<RepoSummaryDto | null> {
  const row = await fetchRepoSummary(assertRepoKey(repoKey));
  return row ? mapRepoSummary(row) : null;
}

export async function loadTrackedRepos(): Promise<RepoSummaryDto[]> {
  return (await fetchTrackedRepos()).map(mapRepoSummary);
}

/**
 * Cached Gold read for one repository. Rendered in a Server Component inside <Suspense>.
 * Invalidated by tag when a sync finishes; otherwise refreshed in the background every 5 minutes.
 */
export async function getRepoOverview(repoKey: string): Promise<RepoSummaryDto | null> {
  "use cache";
  const key = assertRepoKey(repoKey); // validate BEFORE the key becomes a cache tag
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag(repoTag(key));
  return loadRepoOverview(key);
}

export async function getTrackedRepos(): Promise<RepoSummaryDto[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag(REPOS_TAG);
  return loadTrackedRepos();
}