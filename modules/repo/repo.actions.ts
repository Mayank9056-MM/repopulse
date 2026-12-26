"use server";

import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { toSyncStartError } from "@/modules/sync/sync.mapper";
import { startSyncRun } from "@/modules/sync/sync.repository";
import { addRepoInputSchema, type AddRepoResult } from "./repo.schema";
import { parseRepoInput } from "./repo.validation";

/**
 * Validate the repo input, then start the pipeline for it. Returns immediately with a
 * run id; it never waits for the pipeline. Existence of the repo is verified by Databricks.
 */
export async function addRepoAction(input: unknown): Promise<ActionResult<AddRepoResult>> {
  const parsed = addRepoInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "INVALID_INPUT",
      parsed.error.issues[0]?.message ?? "Invalid input.",
      zodFieldErrors(parsed.error),
    );
  }

  const repo = parseRepoInput(parsed.data.input);
  if (!repo.ok) return fail("INVALID_INPUT", repo.message, { input: [repo.message] });

  try {
    const { runId } = await startSyncRun(repo.repo, parsed.data.requestId);
    return ok({ repo: repo.repo.key, runId });
  } catch (error) {
    const { code, message } = toSyncStartError(error);
    return fail(code, message);
  }
}