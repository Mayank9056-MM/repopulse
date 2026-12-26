# Databricks notebook source
# MAGIC %md
# MAGIC # 03 · Gold analytics
# MAGIC Builds what the web app reads, for ONE repository:
# MAGIC * `gold_daily_activity`: one row per UTC day in the observed range (zero = real inactivity)
# MAGIC * `gold_repo_summary`: overview, observation window and `activity_data_status`
# MAGIC
# MAGIC Missing data is never turned into zero activity: days before the repo existed, or before the fetched
# MAGIC history begins, get no row, and thin data is reported as `insufficient` / `partial`.

# COMMAND ----------

# [pure]
import math
import re
from datetime import timedelta

from pyspark.sql import functions as F

CATALOG = "workspace"
SCHEMA = "repopulse"
MIN_OBSERVED_DAYS = 14  # below this the summary says `insufficient`
HEALTH_SCORE_VERSION = "v1"
REPO_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?/[a-z0-9._-]{1,100}$")

GOLD_DAILY_SPEC = [("repo", "string"), ("day", "date"), ("commits", "bigint"), ("authors", "bigint"), ("merge_commits", "bigint")]
GOLD_SUMMARY_SPEC = [
    ("repo", "string"), ("full_name", "string"), ("description", "string"), ("html_url", "string"),
    ("language", "string"), ("stars", "bigint"), ("forks", "bigint"), ("watchers", "bigint"),
    ("open_issues_and_prs", "bigint"), ("default_branch", "string"), ("archived", "boolean"),
    ("repo_created_at", "timestamp"), ("window_days", "int"), ("window_start", "timestamp"),
    ("window_end", "timestamp"), ("observed_start", "date"), ("observed_days", "int"),
    ("commits_in_window", "bigint"), ("active_days", "bigint"), ("authors_in_window", "bigint"),
    ("last_commit_at", "timestamp"), ("activity_data_status", "string"),
    ("health_score", "int"), ("health_verdict", "string"),
    ("health_recency_score", "int"), ("health_consistency_score", "int"),
    ("health_volume_score", "int"), ("health_contributors_score", "int"),
    ("health_score_version", "string"),
    ("last_ingested_at", "timestamp"),
]
SPECS = {"gold_daily_activity": GOLD_DAILY_SPEC, "gold_repo_summary": GOLD_SUMMARY_SPEC}


def table(name):
    return f"{CATALOG}.{SCHEMA}.{name}"


def ddl(spec):
    return ", ".join(f"{name} {typ}" for name, typ in spec)


def conform(df, spec):
    return df.select(*[F.col(name).cast(typ).alias(name) for name, typ in spec])


class PipelineError(Exception):
    def __init__(self, code, detail):
        super().__init__(f"{code}: {detail}")
        self.code = code


def parse_repo(raw_repo):
    repo = (raw_repo or "").strip().lower()
    name = repo.split("/")[-1]
    if not REPO_PATTERN.match(repo) or name in (".", ".."):
        raise PipelineError("INVALID_PARAMETER", "repo must look like owner/name")
    return repo


def date_range(start, end):
    return [start + timedelta(days=i) for i in range((end - start).days + 1)]


def plan_observation(window_start, window_end, repo_created_at, truncated, oldest_committed_at, min_observed_days=MIN_OBSERVED_DAYS):
    """Which days can we trust, and is there enough of them?

    * a repo younger than the window has no data before it existed (not "zero activity")
    * GitHub /commits?since= paginates by committer.date, so when the page cap cuts history,
      advance observed_start past the oldest fetched committed_at day (that day itself is partial)
    """
    start = window_start.date()
    if repo_created_at is not None:
        start = max(start, repo_created_at.date())
    if truncated and oldest_committed_at is not None:
        start = max(start, oldest_committed_at.date() + timedelta(days=1))
    end = window_end.date()
    observed_days = max((end - start).days + 1, 0)
    if observed_days < min_observed_days:
        status = "insufficient"
    elif truncated:
        status = "partial"
    else:
        status = "ok"
    return start, observed_days, status


def compute_health_score(
    window_end,
    observed_days,
    status,
    archived,
    commits_in_window,
    active_days,
    authors_in_window,
    last_commit_at,
    min_observed_days=MIN_OBSERVED_DAYS,
):
    """Deterministic Health Score v1 (0-100) using verified commit metrics only.

    Weights: recency 30, active-day consistency 30, commit volume 25, contributors 15.
    Archived repositories are classified separately with a NULL score.
    Repositories with fewer than min_observed_days (14) valid UTC days get NULL score & verdict.
    """
    empty = {
        "health_score": None,
        "health_verdict": None,
        "health_recency_score": None,
        "health_consistency_score": None,
        "health_volume_score": None,
        "health_contributors_score": None,
        "health_score_version": HEALTH_SCORE_VERSION,
    }
    if bool(archived):
        empty["health_verdict"] = "Archived"
        return empty
    if observed_days < min_observed_days or status == "insufficient":
        return empty

    commits = max(int(commits_in_window or 0), 0)
    active = max(int(active_days or 0), 0)
    authors = max(int(authors_in_window or 0), 0)

    if last_commit_at is None:
        recency = 0
    else:
        days_since = max((window_end.date() - last_commit_at.date()).days, 0)
        if days_since > 90:
            recency = 0
        elif days_since <= 7:
            recency = 30
        else:
            recency = round(30 * (90 - days_since) / 83)

    consistency = min(30, round(30 * (min(active, observed_days) / observed_days) / 0.50))
    commits_per_30d = commits * 30.0 / observed_days
    volume = min(25, round(25 * math.log1p(commits_per_30d) / math.log1p(100)))
    contributors = min(15, round(15 * math.log1p(authors) / math.log1p(10)))
    score = min(100, recency + consistency + volume + contributors)

    if score == 0:
        verdict = "Inactive"
    elif score >= 80:
        verdict = "Active"
    elif score >= 60:
        verdict = "Healthy"
    elif score >= 35:
        verdict = "Slowing"
    else:
        verdict = "Dormant"

    return {
        "health_score": int(score),
        "health_verdict": verdict,
        "health_recency_score": int(recency),
        "health_consistency_score": int(consistency),
        "health_volume_score": int(volume),
        "health_contributors_score": int(contributors),
        "health_score_version": HEALTH_SCORE_VERSION,
    }


def _in_range(commits_df, observed_start, window_end_date):
    day = F.to_date("authored_at")
    return commits_df.withColumn("day", day).where((F.col("day") >= F.lit(observed_start)) & (F.col("day") <= F.lit(window_end_date)))


def build_gold_daily(spark, commits_df, repo, observed_start, window_end_date):
    days = spark.createDataFrame([(d,) for d in date_range(observed_start, window_end_date)], "day date")
    per_day = _in_range(commits_df, observed_start, window_end_date).groupBy("day").agg(
        F.count(F.lit(1)).alias("commits"),
        F.countDistinct("author_key").alias("authors"),
        F.sum(F.col("is_merge").cast("int")).alias("merge_commits"),
    )
    return (
        days.join(per_day, "day", "left")
        .fillna(0, subset=["commits", "authors", "merge_commits"])
        .withColumn("repo", F.lit(repo))
    )


def build_gold_summary(spark, repo, repo_row, commits_df, run, observed_start, observed_days, status):
    in_range = _in_range(commits_df, observed_start, run["window_end"].date())
    agg = in_range.agg(
        F.count(F.lit(1)).alias("commits"),
        F.countDistinct("day").alias("active_days"),
        F.countDistinct("author_key").alias("authors"),
        F.max("authored_at").alias("last_commit_at"),
    ).collect()[0]
    health = compute_health_score(
        window_end=run["window_end"],
        observed_days=observed_days,
        status=status,
        archived=repo_row["archived"],
        commits_in_window=agg["commits"],
        active_days=agg["active_days"],
        authors_in_window=agg["authors"],
        last_commit_at=agg["last_commit_at"],
    )
    row = {
        "repo": repo,
        "full_name": repo_row["full_name"],
        "description": repo_row["description"],
        "html_url": repo_row["html_url"],
        "language": repo_row["language"],
        "stars": repo_row["stars"],
        "forks": repo_row["forks"],
        "watchers": repo_row["watchers"],
        "open_issues_and_prs": repo_row["open_issues_and_prs"],
        "default_branch": repo_row["default_branch"],
        "archived": repo_row["archived"],
        "repo_created_at": repo_row["repo_created_at"],
        "window_days": run["window_days"],
        "window_start": run["window_start"],
        "window_end": run["window_end"],
        "observed_start": observed_start,
        "observed_days": observed_days,
        "commits_in_window": agg["commits"],
        "active_days": agg["active_days"],
        "authors_in_window": agg["authors"],
        "last_commit_at": agg["last_commit_at"],
        "activity_data_status": status,
        **health,
        "last_ingested_at": run["finished_at"],
    }
    return spark.createDataFrame([tuple(row[name] for name, _ in GOLD_SUMMARY_SPEC)], ddl(GOLD_SUMMARY_SPEC))


# COMMAND ----------

spark.conf.set("spark.sql.session.timeZone", "UTC")

dbutils.widgets.text("repo", "vercel/next.js")
dbutils.widgets.text("window_days", "90")
repo = parse_repo(dbutils.widgets.get("repo"))
print(f"repo={repo}")


def replace_repo_rows(df, name, spec):
    (conform(df, spec).write.mode("overwrite").option("replaceWhere", f"repo = '{repo}'").saveAsTable(table(name)))


# COMMAND ----------

runs = (
    spark.table(table("bronze_ingestion_runs"))
    .where((F.col("repo") == repo) & (F.col("endpoint") == "commits"))
    .orderBy(F.col("finished_at").desc())
    .limit(1)
    .collect()
)
if not runs:
    raise PipelineError("NO_BRONZE_DATA", f"no completed commits ingestion for {repo}")
run = runs[0].asDict()

repo_rows = spark.table(table("silver_repo")).where(F.col("repo") == repo).collect()
if not repo_rows:
    raise PipelineError("NO_SILVER_DATA", f"silver_repo has no row for {repo}")
repo_row = repo_rows[0].asDict()

commits_df = spark.table(table("silver_commits")).where(F.col("repo") == repo)
# Fall back to authored_at only if committed_at is unexpectedly null across all fetched commits.
oldest_row = commits_df.agg(F.min("committed_at"), F.min("authored_at")).collect()[0]
oldest = oldest_row[0] if oldest_row[0] is not None else oldest_row[1]

observed_start, observed_days, status = plan_observation(
    run["window_start"], run["window_end"], repo_row["repo_created_at"], run["truncated"], oldest
)
print(f"observed_start={observed_start} observed_days={observed_days} status={status} truncated={run['truncated']}")

# COMMAND ----------

daily = build_gold_daily(spark, commits_df, repo, observed_start, run["window_end"].date())
summary = build_gold_summary(spark, repo, repo_row, commits_df, run, observed_start, observed_days, status)

replace_repo_rows(daily, "gold_daily_activity", GOLD_DAILY_SPEC)
replace_repo_rows(summary, "gold_repo_summary", GOLD_SUMMARY_SPEC)

display(spark.table(table("gold_repo_summary")).where(F.col("repo") == repo))
