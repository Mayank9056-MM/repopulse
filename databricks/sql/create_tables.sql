-- RepoPulse tables. Run once in the Databricks SQL editor (safe to re-run).
-- This file is the CONTRACT between the notebooks and the Next.js repositories:
-- the notebooks cast every write to exactly these columns, and the web app reads Gold only.

CREATE SCHEMA IF NOT EXISTS workspace.repopulse;

-- ============================ BRONZE (raw, append-only) ============================

-- One row per endpoint per ingestion. A row here means that endpoint's data was written completely.
CREATE TABLE IF NOT EXISTS workspace.repopulse.bronze_ingestion_runs (
  ingestion_id    STRING,
  repo            STRING,
  endpoint        STRING,
  window_days     INT,
  window_start    TIMESTAMP,
  window_end      TIMESTAMP,
  records_fetched BIGINT,
  pages_fetched   BIGINT,
  truncated       BOOLEAN   COMMENT 'true when the page cap was hit and older records are missing',
  started_at      TIMESTAMP,
  finished_at     TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workspace.repopulse.bronze_repo (
  ingestion_id STRING,
  repo         STRING,
  ingested_at  TIMESTAMP,
  raw_json     STRING
);

CREATE TABLE IF NOT EXISTS workspace.repopulse.bronze_commits (
  ingestion_id STRING,
  repo         STRING,
  ingested_at  TIMESTAMP,
  raw_json     STRING
);

-- ============================ SILVER (typed, latest ingestion per repo) ============================

CREATE TABLE IF NOT EXISTS workspace.repopulse.silver_repo (
  repo                STRING,
  full_name           STRING,
  description         STRING,
  html_url            STRING,
  language            STRING,
  stars               BIGINT,
  forks               BIGINT,
  watchers            BIGINT,
  open_issues_and_prs BIGINT COMMENT 'GitHub counts open pull requests in this number',
  default_branch      STRING,
  license_spdx        STRING,
  repo_created_at     TIMESTAMP,
  pushed_at           TIMESTAMP,
  archived            BOOLEAN,
  is_fork             BOOLEAN,
  ingestion_id        STRING,
  ingested_at         TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workspace.repopulse.silver_commits (
  repo         STRING,
  sha          STRING,
  author_key   STRING    COMMENT 'GitHub login, else name:<lowercased author name>',
  author_login STRING,
  author_name  STRING,
  authored_at  TIMESTAMP,
  committed_at TIMESTAMP,
  title        STRING,
  is_merge     BOOLEAN,
  ingestion_id STRING,
  ingested_at  TIMESTAMP
);

-- ============================ GOLD (what the web app reads) ============================

-- One row per UTC day from observed_start to window_end. Zero commits = real inactivity.
-- Days before the repo existed, or before the fetched history begins, have NO row.
CREATE TABLE IF NOT EXISTS workspace.repopulse.gold_daily_activity (
  repo          STRING,
  day           DATE,
  commits       BIGINT,
  authors       BIGINT,
  merge_commits BIGINT
);

-- One row per repo: overview plus the observation window and data-quality status.
CREATE TABLE IF NOT EXISTS workspace.repopulse.gold_repo_summary (
  repo                 STRING,
  full_name            STRING,
  description          STRING,
  html_url             STRING,
  language             STRING,
  stars                BIGINT,
  forks                BIGINT,
  watchers             BIGINT,
  open_issues_and_prs  BIGINT,
  default_branch       STRING,
  archived             BOOLEAN,
  repo_created_at      TIMESTAMP,
  window_days          INT,
  window_start         TIMESTAMP,
  window_end           TIMESTAMP,
  observed_start       DATE      COMMENT 'first day with trustworthy data',
  observed_days        INT,
  commits_in_window    BIGINT,
  active_days          BIGINT,
  authors_in_window    BIGINT,
  last_commit_at       TIMESTAMP,
  activity_data_status STRING    COMMENT 'ok | partial (page cap hit) | insufficient (too few observed days)',
  last_ingested_at     TIMESTAMP
);