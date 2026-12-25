# RepoPulse data pipeline (Databricks)

Medallion pipeline for one repository per run. Next.js starts it through the Jobs API and reads **Gold** through the SQL Statement Execution API.

| Notebook | Layer | Does |
|---|---|---|
| `01_bronze_ingestion.py` | Bronze | Fetches repo metadata + commits from GitHub for the last `window_days` UTC days; appends raw JSON; writes a run record last |
| `02_silver_transformation.py` | Silver | Parses the latest completed ingestion into typed tables; replaces this repo's rows |
| `03_gold_analytics.py` | Gold | Daily activity + repo summary with an explicit observation window and data-quality status |

## One-time setup
1. Run `sql/create_tables.sql` in the SQL editor. It is the schema contract: notebooks cast every write to these columns.
2. Create the secret `repopulse/github_token` (GitHub fine-grained token, public repositories, read-only).
3. Import the three notebooks into the workspace folder `RepoPulse/`.
4. Job `RepoPulse`: three **serverless notebook tasks** in order bronze -> silver -> gold, **Retries: 0**.
   Define `repo` and `window_days` under **Job parameters** only (the API rejects job-level and task-level parameters together).

## Failure codes
Notebooks raise `PipelineError("<CODE>: ...")`. The web app reads the code from `runs/get-output` and shows a safe message.
`REPO_NOT_FOUND` and `GITHUB_RATE_LIMITED` get their own message; every other code (`GITHUB_TOKEN_MISSING`, `GITHUB_TOKEN_INVALID`, `GITHUB_FORBIDDEN`, `INVALID_PARAMETER`, `NO_BRONZE_DATA`, `NO_SILVER_DATA`, ...) shows the generic failure message and is diagnosed in the Databricks run page.

## Data-quality rules
* Zero activity is only reported for days we actually observed. Days before the repo existed, or before the fetched history begins (page cap hit), have no row.
* `activity_data_status`: `ok`, `partial` (page cap hit, oldest history missing) or `insufficient` (fewer than `MIN_OBSERVED_DAYS` = 14 observed days).
* Commit counts are for the default branch.