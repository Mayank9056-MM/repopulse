# Databricks notebook source
# MAGIC %md
# MAGIC # 01 · Bronze ingestion
# MAGIC Fetches raw GitHub data for ONE repository and appends it, untouched, to the Bronze tables.
# MAGIC
# MAGIC **Job parameters:** `repo` (owner/name) and `window_days`.
# MAGIC **Secret:** scope `repopulse`, key `github_token`.
# MAGIC **Failures** raise `PipelineError("<CODE>: ...")`. The web app reads the code from the run output.

# COMMAND ----------

# [pure]
import json
import re
import time
import uuid
from datetime import datetime, timedelta, timezone

import requests
from pyspark.sql import functions as F

CATALOG = "workspace"
SCHEMA = "repopulse"
SECRET_SCOPE = "repopulse"
SECRET_KEY = "github_token"
PER_PAGE = 100
MAX_PAGES = 100  # 10,000 commits; beyond that the run is flagged `truncated`
MAX_WINDOW_DAYS = 365
REPO_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?/[a-z0-9._-]{1,100}$")

RAW_SPEC = [("ingestion_id", "string"), ("repo", "string"), ("ingested_at", "timestamp"), ("raw_json", "string")]
RUNS_SPEC = [
    ("ingestion_id", "string"), ("repo", "string"), ("endpoint", "string"), ("window_days", "int"),
    ("window_start", "timestamp"), ("window_end", "timestamp"), ("records_fetched", "bigint"),
    ("pages_fetched", "bigint"), ("truncated", "boolean"), ("started_at", "timestamp"), ("finished_at", "timestamp"),
]
SPECS = {"bronze_repo": RAW_SPEC, "bronze_commits": RAW_SPEC, "bronze_ingestion_runs": RUNS_SPEC}


def table(name):
    return f"{CATALOG}.{SCHEMA}.{name}"


def ddl(spec):
    return ", ".join(f"{name} {typ}" for name, typ in spec)


def conform(df, spec):
    """Select exactly the table's columns with exactly its types (the SQL file is the contract)."""
    return df.select(*[F.col(name).cast(typ).alias(name) for name, typ in spec])


class PipelineError(Exception):
    """The message always starts with a code the web app understands (REPO_NOT_FOUND, ...)."""

    def __init__(self, code, detail):
        super().__init__(f"{code}: {detail}")
        self.code = code


def parse_parameters(raw_repo, raw_window_days):
    """Validate job parameters again here. Never trust that the caller already did."""
    repo = (raw_repo or "").strip().lower()
    name = repo.split("/")[-1]
    if not REPO_PATTERN.match(repo) or name in (".", ".."):
        raise PipelineError("INVALID_PARAMETER", "repo must look like owner/name")
    try:
        window_days = int(str(raw_window_days).strip())
    except ValueError:
        raise PipelineError("INVALID_PARAMETER", "window_days must be a whole number") from None
    if not 1 <= window_days <= MAX_WINDOW_DAYS:
        raise PipelineError("INVALID_PARAMETER", f"window_days must be between 1 and {MAX_WINDOW_DAYS}")
    return repo, window_days


def compute_window(now, window_days):
    """The last `window_days` UTC calendar days including today. Starting at midnight keeps the first day complete."""
    start = (now - timedelta(days=window_days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return start, now


class GitHubClient:
    def __init__(self, token, session=None, sleep=time.sleep):
        self.session = session or requests.Session()
        self.session.headers.update({
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "repopulse-pipeline",
        })
        self.sleep = sleep

    def get(self, path, params=None):
        for attempt in range(3):
            resp = self.session.get(f"https://api.github.com{path}", params=params, timeout=30)
            status = resp.status_code
            if status == 404:
                raise PipelineError("REPO_NOT_FOUND", f"GitHub returned 404 for {path} (missing or private)")
            if status == 401:
                raise PipelineError("GITHUB_TOKEN_INVALID", "GitHub rejected the token")
            if status in (403, 429):
                limited = status == 429 or resp.headers.get("x-ratelimit-remaining") == "0" or "retry-after" in resp.headers
                if limited:
                    reset = resp.headers.get("x-ratelimit-reset", "unknown")
                    raise PipelineError("GITHUB_RATE_LIMITED", f"limit reached, resets at epoch {reset}")
                raise PipelineError("GITHUB_FORBIDDEN", f"GitHub returned 403 for {path}")
            if status >= 500 and attempt < 2:
                self.sleep(2 ** attempt)
                continue
            if status == 409:  # empty repository: no commits yet
                return resp
            resp.raise_for_status()
            return resp


def fetch_commits(client, repo, since_iso, until_iso=None, max_pages=MAX_PAGES):
    """Newest first. Returns (commits, pages_fetched, truncated)."""
    commits, pages = [], 0
    for page in range(1, max_pages + 1):
        params = {"since": since_iso, "per_page": PER_PAGE, "page": page}
        if until_iso is not None:
            params["until"] = until_iso
        resp = client.get(f"/repos/{repo}/commits", params)
        pages += 1
        if resp.status_code == 409:
            return [], pages, False
        batch = resp.json()
        commits.extend(batch)
        if len(batch) < PER_PAGE:
            return commits, pages, False
    return commits, pages, True


# COMMAND ----------

dbutils.widgets.text("repo", "vercel/next.js")
dbutils.widgets.text("window_days", "90")
repo, window_days = parse_parameters(dbutils.widgets.get("repo"), dbutils.widgets.get("window_days"))
print(f"repo={repo} window_days={window_days}")

try:
    token = dbutils.secrets.get(SECRET_SCOPE, SECRET_KEY)
except Exception as exc:
    raise PipelineError("GITHUB_TOKEN_MISSING", f"secret {SECRET_SCOPE}/{SECRET_KEY} is not readable") from exc

# COMMAND ----------

started_at = datetime.now(timezone.utc)
window_start, window_end = compute_window(started_at, window_days)
since_iso = window_start.strftime("%Y-%m-%dT%H:%M:%SZ")
until_iso = window_end.strftime("%Y-%m-%dT%H:%M:%SZ")

client = GitHubClient(token)
repo_json = client.get(f"/repos/{repo}").json()  # raises REPO_NOT_FOUND before any write happens
commits, pages, truncated = fetch_commits(client, repo, since_iso, until_iso)
fetched_at = datetime.now(timezone.utc)
print(f"commits={len(commits)} pages={pages} truncated={truncated} since={since_iso} until={until_iso}")

# COMMAND ----------

# Everything is fetched before anything is written. The runs table is written LAST:
# a row there means that endpoint's data is complete, and Silver only trusts such ingestions.
ingestion_id = str(uuid.uuid4())
raw_schema = ddl(RAW_SPEC)

repo_rows = [(ingestion_id, repo, fetched_at, json.dumps(repo_json))]
commit_rows = [(ingestion_id, repo, fetched_at, json.dumps(c)) for c in commits]

conform(spark.createDataFrame(repo_rows, raw_schema), RAW_SPEC).write.mode("append").saveAsTable(table("bronze_repo"))
if commit_rows:
    conform(spark.createDataFrame(commit_rows, raw_schema), RAW_SPEC).write.mode("append").saveAsTable(table("bronze_commits"))

finished_at = datetime.now(timezone.utc)
run_rows = [
    (ingestion_id, repo, "repo", window_days, window_start, window_end, 1, 1, False, started_at, finished_at),
    (ingestion_id, repo, "commits", window_days, window_start, window_end, len(commits), pages, truncated, started_at, finished_at),
]
conform(spark.createDataFrame(run_rows, ddl(RUNS_SPEC)), RUNS_SPEC).write.mode("append").saveAsTable(table("bronze_ingestion_runs"))

dbutils.notebook.exit(json.dumps({"ingestion_id": ingestion_id, "repo": repo, "commits": len(commits), "truncated": truncated}))
