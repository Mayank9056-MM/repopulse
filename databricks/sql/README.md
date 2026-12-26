# RepoPulse data pipeline (Databricks)

Medallion pipeline for one repository per run. Next.js starts it through the Jobs API and reads **Gold** through the SQL Statement Execution API.

| Notebook | Layer | Does |
|---|---|---|
| `01_bronze_ingestion.py` | Bronze | Fetches repo metadata + commits from GitHub for the last `window_days` UTC days; appends raw JSON; writes a run record last |
| `02_silver_transformation.py` | Silver | Parses the latest completed ingestion into typed tables; replaces this repo's rows |
| `03_gold_analytics.py` | Gold | Daily activity + repo summary with an explicit observation window and data-quality status |

## One-time setup
1. Run `sql/create_tables.sql` in the SQL editor. It is the schema contract: notebooks cast every write to these columns.
   - Upgrading an existing table from before Health Score v1: run `ALTER TABLE workspace.repopulse.gold_repo_summary ADD COLUMNS (...)` for the 7 `health_*` columns defined in `create_tables.sql`.
2. Create the secret `repopulse/github_token` (GitHub fine-grained token, public repositories, read-only).
3. Import the three notebooks into the workspace folder `RepoPulse/`.
4. Job `RepoPulse`: three **serverless notebook tasks** in order bronze -> silver -> gold, **Max concurrent runs: 1**, **Retries: 0** explicitly on each task.
   Define `repo` and `window_days` under **Job parameters** only (the API rejects job-level and task-level parameters together).

## Failure codes
Notebooks raise `PipelineError("<CODE>: ...")`. The web app reads the code from `runs/get-output` and shows a safe message.
`REPO_NOT_FOUND` and `GITHUB_RATE_LIMITED` get their own message; every other code (`GITHUB_TOKEN_MISSING`, `GITHUB_TOKEN_INVALID`, `GITHUB_FORBIDDEN`, `INVALID_PARAMETER`, `NO_BRONZE_DATA`, `NO_SILVER_DATA`, ...) shows the generic failure message and is diagnosed in the Databricks run page.

## Data-quality rules
* Zero activity is only reported for days we actually observed. Days before the repo existed, or before the fetched history begins (page cap hit, bounded by `committed_at` because GitHub's `since`/`until` filters `committer.date`), have no row.
* `activity_data_status`: `ok`, `partial` (page cap hit, oldest history missing) or `insufficient` (fewer than `MIN_OBSERVED_DAYS` = 14 observed days).
* Commit counts are for the default branch.

## Health Score v1 (PySpark Gold)
Calculated deterministically in `03_gold_analytics.py` using verified default-branch commit metrics only (no issue, PR, or release metrics):

| Factor | Max | Formula |
|---|---|---|
| Recency | 30 | `<= 7` days since `last_commit_at`: 30; `7–90`: `round(30 * (90 - days) / 83)`; `> 90` or null: 0 |
| Active-day consistency | 30 | `min(30, round(30 * (active_days / observed_days) / 0.50))` |
| Commit volume | 25 | `commits_per_30d = commits * 30 / observed_days`; `min(25, round(25 * log1p(commits_per_30d) / log1p(100)))` |
| Contributors | 15 | `min(15, round(15 * log1p(authors_in_window) / log1p(10)))` |

Verdicts: `80–100` `Active`, `60–79` `Healthy`, `35–59` `Slowing`, `1–34` `Dormant`, `0` `Inactive`.
* **Archived repositories:** `health_verdict = "Archived"`, score and factor scores are `NULL`.
* **Insufficient history (`observed_days < 14`):** score, factors, and verdict are `NULL` (non-archived).
* **Limitations:** Reflects default-branch commit activity only; does not measure issue triage, PR review speed, release cadence, or maintainer burnout. Small solo tools naturally score lower on contributor diversity (max 15 pts).

## Local pure-function tests
Run `python3 -m unittest discover -s databricks/tests -v` (requires Python 3.10+ stdlib only; no Spark required).