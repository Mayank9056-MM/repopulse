"use server";

import { updateTag } from "next/cache";
import { repoTag } from "@/lib/cache-tags";
import { assertRepoKey } from "@/modules/repo/repo.validation";

/** Expire this repo's cached reads now, so the next render shows the new sync. */
export async function refreshRepoAction(repo: string) {
  updateTag(repoTag(assertRepoKey(repo)));
}
