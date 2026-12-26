# Databricks notebook source
# MAGIC %md
# MAGIC # 02 · Silver transformation
# MAGIC Parses the raw JSON of the **latest completed ingestion** of one repository into typed tables.
# MAGIC Silver mirrors GitHub's current state: it is replaced for this repo on every run (Bronze keeps the history).
# MAGIC
# MAGIC **Job parameters:** `repo`, `window_days` (only `repo` is used here).

# COMMAND ----------

# [pure]
import re

from pyspark.sql import functions as F

CATALOG = "workspace"
SCHEMA = "repopulse"
REPO_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?/[a-z0-9._-]{1,100}$")

SILVER_REPO_SPEC = [
    ("repo", "string"), ("full_name", "string"), ("description", "string"), ("html_url", "string"),
    ("language", "string"), ("stars", "bigint"), ("forks", "bigint"), ("watchers", "bigint"),
    ("open_issues_and_prs", "bigint"), ("default_branch", "string"), ("license_spdx", "string"),
    ("repo_created_at", "timestamp"), ("pushed_at", "timestamp"), ("archived", "boolean"),
    ("is_fork", "boolean"), ("ingestion_id", "string"), ("ingested_at", "timestamp"),
]
SILVER_COMMITS_SPEC = [
    ("repo", "string"), ("sha", "string"), ("author_key", "string"), ("author_login", "string"),
    ("author_name", "string"), ("authored_at", "timestamp"), ("committed_at", "timestamp"),
    ("title", "string"), ("is_merge", "boolean"), ("ingestion_id", "string"), ("ingested_at", "timestamp"),
]
SPECS = {"silver_repo": SILVER_REPO_SPEC, "silver_commits": SILVER_COMMITS_SPEC}

COMMIT_JSON_SCHEMA = (
    "sha STRING, "
    "commit STRUCT<author: STRUCT<name: STRING, date: STRING>, committer: STRUCT<date: STRING>, message: STRING>, "
    "author STRUCT<login: STRING>, "
    "parents ARRAY<STRUCT<sha: STRING>>"
)
REPO_JSON_SCHEMA = (
    "full_name STRING, description STRING, html_url STRING, language STRING, "
    "stargazers_count BIGINT, forks_count BIGINT, subscribers_count BIGINT, open_issues_count BIGINT, "
    "default_branch STRING, created_at STRING, pushed_at STRING, archived BOOLEAN, fork BOOLEAN, "
    "license STRUCT<spdx_id: STRING>"
)


def table(name):
    return f"{CATALOG}.{SCHEMA}.{name}"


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


def build_silver_commits(bronze_df):
    parsed = bronze_df.select("repo", "ingestion_id", "ingested_at", F.from_json("raw_json", COMMIT_JSON_SCHEMA).alias("c"))
    # Empty strings must become NULL so concat("name:", NULL) stays NULL and coalesce falls through to "unknown".
    author_login = F.nullif(F.trim(F.col("c.author.login")), F.lit(""))
    author_name = F.nullif(F.trim(F.col("c.commit.author.name")), F.lit(""))
    title = F.substring(F.split(F.col("c.commit.message"), r"\r?\n").getItem(0), 1, 200)
    return (
        parsed.where(F.col("c.sha").isNotNull())
        .select(
            "repo",
            F.col("c.sha").alias("sha"),
            F.coalesce(author_login, F.concat(F.lit("name:"), F.lower(author_name)), F.lit("unknown")).alias("author_key"),
            author_login.alias("author_login"),
            author_name.alias("author_name"),
            F.to_timestamp("c.commit.author.date").alias("authored_at"),
            F.to_timestamp("c.commit.committer.date").alias("committed_at"),
            title.alias("title"),
            (F.coalesce(F.size("c.parents"), F.lit(0)) > 1).alias("is_merge"),
            "ingestion_id",
            "ingested_at",
        )
        .dropDuplicates(["repo", "sha"])  # pagination can return a commit twice when new commits land mid-fetch
    )


def build_silver_repo(bronze_df):
    parsed = bronze_df.select("repo", "ingestion_id", "ingested_at", F.from_json("raw_json", REPO_JSON_SCHEMA).alias("r"))
    return parsed.select(
        "repo",
        F.col("r.full_name").alias("full_name"),
        F.substring(F.col("r.description"), 1, 300).alias("description"),
        F.col("r.html_url").alias("html_url"),
        F.col("r.language").alias("language"),
        F.col("r.stargazers_count").alias("stars"),
        F.col("r.forks_count").alias("forks"),
        F.col("r.subscribers_count").alias("watchers"),
        F.col("r.open_issues_count").alias("open_issues_and_prs"),
        F.col("r.default_branch").alias("default_branch"),
        F.col("r.license.spdx_id").alias("license_spdx"),
        F.to_timestamp("r.created_at").alias("repo_created_at"),
        F.to_timestamp("r.pushed_at").alias("pushed_at"),
        F.col("r.archived").alias("archived"),
        F.col("r.fork").alias("is_fork"),
        "ingestion_id",
        "ingested_at",
    )


# COMMAND ----------

spark.conf.set("spark.sql.session.timeZone", "UTC")

dbutils.widgets.text("repo", "vercel/next.js")
dbutils.widgets.text("window_days", "90")
repo = parse_repo(dbutils.widgets.get("repo"))
print(f"repo={repo}")


def latest_ingestion_id(endpoint):
    rows = (
        spark.table(table("bronze_ingestion_runs"))
        .where((F.col("repo") == repo) & (F.col("endpoint") == endpoint))
        .orderBy(F.col("finished_at").desc())
        .limit(1)
        .collect()
    )
    if not rows:
        raise PipelineError("NO_BRONZE_DATA", f"no completed {endpoint} ingestion for {repo}")
    return rows[0]["ingestion_id"]


def replace_repo_rows(df, name, spec):
    """Atomically replace this repo's rows in one Delta transaction; other repos are untouched."""
    (conform(df, spec).write.mode("overwrite").option("replaceWhere", f"repo = '{repo}'").saveAsTable(table(name)))


# COMMAND ----------

repo_id = latest_ingestion_id("repo")
commits_id = latest_ingestion_id("commits")

bronze_repo = spark.table(table("bronze_repo")).where((F.col("repo") == repo) & (F.col("ingestion_id") == repo_id))
bronze_commits = spark.table(table("bronze_commits")).where((F.col("repo") == repo) & (F.col("ingestion_id") == commits_id))

silver_repo = build_silver_repo(bronze_repo)
silver_commits = build_silver_commits(bronze_commits)

replace_repo_rows(silver_repo, "silver_repo", SILVER_REPO_SPEC)
replace_repo_rows(silver_commits, "silver_commits", SILVER_COMMITS_SPEC)

n = spark.table(table("silver_commits")).where(F.col("repo") == repo).count()
print(f"silver_commits rows for {repo}: {n}")
