import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { mapRepoSummary } from "@/modules/repo/repo.mapper";
import { repoSummaryRowSchema, repoSummarySchema, type RepoSummaryRow } from "@/modules/repo/repo.schema";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseSqlColumns(tableName: string): string[] {
  const sql = fs.readFileSync(path.join(ROOT, "databricks/sql/create_tables.sql"), "utf8");
  const pattern = new RegExp(
    `CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+\\S+\\.${tableName}\\s*\\(([\\s\\S]*?)\\);`,
    "i",
  );
  const match = sql.match(pattern);
  assert.ok(match, `Table ${tableName} not found in create_tables.sql`);
  return match[1]
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/,$/, ""))
    .filter((line) => line.length > 0 && !line.startsWith("--"))
    .map((line) => line.split(/\s+/)[0]);
}

function parseSummaryQueryColumns(): string[] {
  const src = fs.readFileSync(path.join(ROOT, "modules/repo/repo.repository.ts"), "utf8");
  const match = src.match(/export const SUMMARY_COLUMNS = `([\s\S]*?)`;/);
  assert.ok(match, "SUMMARY_COLUMNS not found in modules/repo/repo.repository.ts");
  return match[1]
    .split(",")
    .map((col) => col.trim())
    .filter(Boolean);
}

function makeRow(overrides: Partial<RepoSummaryRow> = {}): RepoSummaryRow {
  return {
    repo: "vercel/next.js",
    full_name: "vercel/next.js",
    description: "The React Framework",
    html_url: "https://github.com/vercel/next.js",
    language: "TypeScript",
    stars: 130000,
    forks: 28000,
    watchers: 1500,
    open_issues_and_prs: 3000,
    default_branch: "canary",
    archived: false,
    repo_created_at: "2016-10-05T23:32:51Z",
    window_days: 90,
    window_start: "2026-09-28T00:00:00Z",
    window_end: "2026-12-26T12:00:00Z",
    observed_start: "2026-09-28",
    observed_days: 90,
    commits_in_window: 900,
    active_days: 90,
    authors_in_window: 80,
    last_commit_at: "2026-12-26T11:30:00Z",
    activity_data_status: "ok",
    health_score: 100,
    health_verdict: "Active",
    health_recency_score: 30,
    health_consistency_score: 30,
    health_volume_score: 25,
    health_contributors_score: 15,
    health_score_version: "v1",
    last_ingested_at: "2026-12-26T12:05:00Z",
    ...overrides,
  };
}

describe("gold_repo_summary schema contract", () => {
  it("keeps create_tables.sql, SUMMARY_COLUMNS, and repoSummaryRowSchema identical", () => {
    const sqlCols = parseSqlColumns("gold_repo_summary");
    const queryCols = parseSummaryQueryColumns();
    const zodCols = Object.keys(repoSummaryRowSchema.shape);

    assert.deepEqual(queryCols, sqlCols, "SUMMARY_COLUMNS drifted from create_tables.sql");
    assert.deepEqual(zodCols, sqlCols, "repoSummaryRowSchema drifted from create_tables.sql");
  });

  it("maps a scored Gold row without recalculating Health Score v1", () => {
    const row = repoSummaryRowSchema.parse(makeRow());
    const dto = repoSummarySchema.parse(mapRepoSummary(row));

    assert.deepEqual(dto.health, {
      version: "v1",
      score: 100,
      verdict: "Active",
      factors: { recency: 30, consistency: 30, volume: 25, contributors: 15 },
    });
    assert.equal(dto.url, "https://github.com/vercel/next.js");
  });

  it("maps pre-resync NULL health columns honestly as null (no fake default score)", () => {
    const row = repoSummaryRowSchema.parse(
      makeRow({
        health_score: null,
        health_verdict: null,
        health_recency_score: null,
        health_consistency_score: null,
        health_volume_score: null,
        health_contributors_score: null,
        health_score_version: null,
      }),
    );
    const dto = repoSummarySchema.parse(mapRepoSummary(row));

    assert.deepEqual(dto.health, {
      version: null,
      score: null,
      verdict: null,
      factors: null,
    });
  });

  it("maps archived and partial-factor rows safely and strips non-GitHub URLs", () => {
    const archivedRow = repoSummaryRowSchema.parse(
      makeRow({
        archived: true,
        html_url: "https://evil.example/repo",
        health_score: null,
        health_verdict: "Archived",
        health_recency_score: null,
        health_consistency_score: null,
        health_volume_score: null,
        health_contributors_score: null,
      }),
    );
    const dto = repoSummarySchema.parse(mapRepoSummary(archivedRow));
    assert.equal(dto.archived, true);
    assert.equal(dto.url, null);
    assert.equal(dto.health.verdict, "Archived");
    assert.equal(dto.health.score, null);
    assert.equal(dto.health.factors, null);

    // If any single factor is missing, factors must be null rather than partially populated.
    const partialFactorRow = repoSummaryRowSchema.parse(
      makeRow({ health_contributors_score: null }),
    );
    assert.equal(mapRepoSummary(partialFactorRow).health.factors, null);
  });

  it("rejects out-of-range health scores and unknown verdicts at the boundary", () => {
    assert.throws(() => repoSummaryRowSchema.parse(makeRow({ health_score: 101 })));
    assert.throws(() => repoSummaryRowSchema.parse(makeRow({ health_recency_score: 31 })));
    assert.throws(() =>
      repoSummaryRowSchema.parse(
        makeRow({ health_verdict: "Healthy-ish" as RepoSummaryRow["health_verdict"] }),
      ),
    );
  });
});
