import { NextResponse } from "next/server";
import { invalidateRepoCaches } from "@/lib/cache-tags";
import { DatabricksError } from "@/lib/databricks/client";
import { parseRepoInput, parseRepoParams } from "@/modules/repo/repo.validation";
import { mapRunToDto } from "@/modules/sync/sync.mapper";
import { getSyncRun } from "@/modules/sync/sync.repository";

const NO_STORE = { "Cache-Control": "no-store" };
const RUN_ID = /^\d{1,18}$/;

/** GET /api/repos/{owner}/{repo}/sync-status?runId=123 : polled by the client while a sync runs. */
export async function GET(
  request: Request,
  context: { params: Promise<{ owner: string; repo: string }> },
) {
  const { owner, repo } = await context.params;
  const parsed = parseRepoParams(owner, repo);
  const runId = new URL(request.url).searchParams.get("runId") ?? "";

  if (!parsed.ok || !RUN_ID.test(runId)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400, headers: NO_STORE });
  }

  try {
    const { run, failureReason } = await getSyncRun(runId);
    const runRepo = run.parameters.repo !== undefined ? parseRepoInput(run.parameters.repo) : null;
    if (!runRepo?.ok || runRepo.repo.key !== parsed.repo.key) {
      return NextResponse.json({ error: "Unknown run" }, { status: 404, headers: NO_STORE });
    }
    const dto = mapRunToDto(run, failureReason);
    if (dto.status === "succeeded") invalidateRepoCaches(parsed.repo.key);
    return NextResponse.json(dto, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof DatabricksError && error.kind === "input") {
      return NextResponse.json({ error: "Unknown run" }, { status: 404, headers: NO_STORE });
    }
    console.error("[sync-status] lookup failed", error instanceof DatabricksError ? { kind: error.kind, status: error.status, code: error.code } : error);
    return NextResponse.json({ error: "Status temporarily unavailable" }, { status: 502, headers: NO_STORE });
  }
}