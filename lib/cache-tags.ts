import "server-only";
import { revalidateTag } from "next/cache";

/** Every cached Gold read for one repository carries this tag. */
export const repoTag = (repoKey: string) => `repo:${repoKey}`;
/** Cached reads that span repositories (the tracked list). */
export const REPOS_TAG = "repos";

/**
 * Mark cached Gold reads stale after a pipeline run finished. "max" = stale-while-revalidate:
 * the next visitor gets the old page instantly and the fresh one is rebuilt in the background.
 * Safe to call repeatedly.
 */
export function invalidateRepoCaches(repoKey: string): void {
  revalidateTag(repoTag(repoKey), "max");
  revalidateTag(REPOS_TAG, "max");
}