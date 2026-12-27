<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/repopulse-brand/logo/repopulse-logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./public/repopulse-brand/logo/repopulse-logo-light.svg">
  <img alt="RepoPulse" src="./public/repopulse-brand/logo/repopulse-logo-dark.svg" width="214">
</picture>

### Is this repository still alive?

RepoPulse turns raw public GitHub commit history into clear, auditable repository health analytics. Instead of guessing from star counts or a single push timestamp, developers inspect verified UTC daily activity and a deterministic 0–100 Health Score computed on a Databricks Bronze → Silver → Gold pipeline.

[Live Demo](https://repopulse.mayank-mm.me/) · [GitHub Repository](https://github.com/Mayank9056-MM/repopulse) · [Pipeline Docs](./databricks/sql/README.md) · [License](./LICENSE)

*Submitted for the Open Source Challenge – STACK TRACE Zone, .NET Conf Amravati 2027*

<br>

![Next.js 16.5.3](https://img.shields.io/badge/Next.js-16.5.3-000000?style=flat-square&logo=next.js&logoColor=white)
![React 19.3.1](https://img.shields.io/badge/React-19.3.1-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS 4.3.3](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Databricks](https://img.shields.io/badge/Databricks-PySpark_%26_Delta-FF3621?style=flat-square&logo=databricks&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-087F5B?style=flat-square)

</div>

---

## Screenshots / Demo

**Live Demo:** [https://repopulse.mayank-mm.me/](https://repopulse.mayank-mm.me/)

### Landing Page (`/`)
Enter any public GitHub URL or `owner/name` to start a 90-day UTC analysis, or pick one of the example repositories.

![RepoPulse landing page with hero graphic and repository input bar](./docs/screenshots/landing.png)

### Tracked Repositories (`/repos`)
Browse previously synced repositories side by side, including scored repos (`Active`, `Healthy`) and repositories withheld from scoring when observation history is under 14 days (`< 14d observed`).

![Tracked repositories directory showing health verdicts, scores, commit counts, and last commit dates](./docs/screenshots/repositories.png)

### Live Pipeline Sync (`/repos/<owner>/<repo>?run=<runId>`)
Triggering a sync shows real-time progress across the three Databricks notebook tasks (`bronze_ingestion`, `silver_transformation`, and `gold_analytics`).

![Live sync progress card tracking Bronze, Silver, and Gold Databricks job stages](./docs/screenshots/sync-progress.png)

### Repository Overview (`/repos/<owner>/<repo>`)
Inspect the deterministic Health Score `v1`, its four-factor breakdown, and the 90-day default-branch development activity KPIs.

![Repository overview displaying Health Score 97/100, factor breakdown, and 90-day activity metrics for react/react](./docs/screenshots/repo-overview.png)

### Daily Activity Analytics (`/repos/<owner>/<repo>/activity`)
Explore daily UTC commit and contributor activity alongside a newest-first audit table (`Commits`, `Authors`, `Merges`).

![Daily activity page showing the active contributors bar chart across the 90-day UTC window and daily breakdown table](./docs/screenshots/repo-activity.png)

> Brand artwork (logos, favicons, hero graphics, and SVG illustrations used across the UI) is organized under [`public/repopulse-brand/`](./public/repopulse-brand/README.md).

---

## Problem Statement

Evaluating whether an open-source GitHub repository is actively maintained is harder than it looks from raw GitHub pages:

- **Vanity metrics mislead:** Star counts and total forks accumulate over years and stay high long after maintenance slows down or stops.
- **Raw commit lists lack context:** Scanning paginated commits does not immediately show active-day consistency, distinct contributor breadth, or whether quiet periods reflect real inactivity versus missing data.
- **Pagination and clock quirks distort charts:** GitHub's `/commits` endpoint filters `since`/`until` by `committer.date`, pagination can return duplicate SHAs when new commits land mid-fetch, and large repositories can hit page caps — naively filling missing days with zero fabricates inactivity.
- **Opaque scores erode trust:** Black-box "health grades" make it impossible for engineers to verify how a rating was derived or notice when history is incomplete.

RepoPulse addresses this by separating raw ingestion, normalization, and aggregation into an auditable Databricks medallion pipeline. Every number in the dashboard comes from typed Gold tables with explicit UTC observation windows, data-quality status flags (`ok`, `partial`, or `insufficient`), and a fully documented scoring formula.

---

## Key Features

- **GitHub Repository Input & Validation:** Accepts `owner/name` or `github.com` URLs (stripping `.git` suffixes, extra paths such as `/tree/main`, query strings, and hashes while rejecting non-`github.com` hosts, credentials, ports, and invalid segments). Shared Zod and pure validation rules run in both the client form and the Server Action.
- **On-Demand Asynchronous Synchronization:** Submitting a repository triggers a Databricks Jobs API 2.2 run (`repo` and `window_days=90`) with SHA-256-derived idempotency tokens (`repoKey:requestId`), redirects to `/repos/<owner>/<repo>?run=<runId>`, and polls status every 3 seconds via TanStack Query until completion (capped at 200 polls / ~10 minutes).
- **Stage-by-Stage Pipeline Progress & Safe Errors:** Displays live progress for `bronze_ingestion`, `silver_transformation`, and `gold_analytics`. Notebook failures are classified server-side into safe browser messages (`REPO_NOT_FOUND`, `GITHUB_RATE_LIMITED`, or generic `PIPELINE_FAILED`) so raw stack traces and workspace URLs never reach the client.
- **Repository Directory (`/repos`):** Lists up to 50 most recently synchronized repositories from `gold_repo_summary` with health verdicts, scores, window commit totals, last commit dates (UTC), and data-quality badges.
- **Repository Overview (`/repos/[owner]/[repo]`):** Displays Health Score v1 and its four-factor breakdown, development activity KPIs (commits, active days, distinct contributors, last commit UTC), repository metadata (stars, forks, watchers, and combined open issues & PRs with tooltip disclosure), default branch, language, archived/partial/insufficient notices, sync freshness, and a re-sync form.
- **Daily UTC Activity Analytics (`/repos/[owner]/[repo]/activity`):** Renders two Recharts bar charts (daily commits and active authors per observed UTC day) alongside a newest-first audit table showing commits, authors, and merge commits. Guards against inconsistent mid-update Gold reads by checking `rows.length !== summary.observed_days`.
- **Databricks-Powered Gold Analytics & Caching:** Queries only Gold tables through the Databricks SQL Statement Execution API using named parameters, explicit column projections (never `SELECT *`), and runtime Zod validation. Next.js `"use cache"` entries revalidate every 5 minutes and are invalidated by tag (`repo:<owner/name>`, `repos`) when a sync succeeds.
- **Responsive UI, Theme Support & Error Boundaries:** Built with a dark-first default theme and a manual light/dark toggle (`next-themes`), desktop tables paired with mobile card layouts, Geist / Geist Mono typography, skip-to-content navigation, reduced-motion CSS support, dynamic Open Graph image generation, `robots.txt` / `sitemap.xml` routes, and branded loading, not-found, and error boundaries.

---

## How It Works / Architecture

RepoPulse uses a **Databricks medallion architecture** as its sole analytics backend and data store. All persisted repository state lives in Databricks Unity Catalog Delta tables — there is no separate relational database (no PostgreSQL or Prisma).

```text
GitHub REST API  ──►  Bronze  ──►  Silver  ──►  Gold  ──►  Next.js Dashboard
```

```mermaid
flowchart LR
    User["Developer Browser"] --> NextUI["Next.js App Router UI"]
    NextUI -->|"addRepoAction"| Server["Next.js Server Layer"]
    NextUI -->|"Poll every 3s"| SyncAPI["GET /api/repos/owner/repo/sync-status"]
    SyncAPI --> Server

    Server -->|"Jobs API 2.2"| Jobs["Databricks Job (3 Serverless Tasks)"]
    Server -->|"SQL Statement API 2.0 (Gold only)"| Warehouse["Databricks SQL Warehouse"]

    subgraph Pipeline["Medallion Pipeline (PySpark & Delta)"]
        Bronze["01 Bronze Ingestion"] --> Silver["02 Silver Transformation"]
        Silver --> Gold["03 Gold Analytics & Health Score v1"]
    end

    Jobs --> Bronze
    GitHub["GitHub REST API"] -->|"Token via Databricks Secrets"| Bronze
    Gold --> GoldTables["Unity Catalog Gold Tables"]
    Warehouse --> GoldTables
    GoldTables -->|"gold_repo_summary & gold_daily_activity"| Server
```

### Component Responsibilities

| Component | Location | Responsibility |
|---|---|---|
| **Next.js Frontend** | `app/`, `components/`, `modules/*/components/` | Landing page, repository directory, overview and activity views, Recharts visualizations, form validation feedback, sync progress UI, and light/dark theming. |
| **Next.js Server-Side Layer** | `modules/*/*.actions.ts`, `*.queries.ts`, `*.repository.ts`, `app/api/repos/[owner]/[repo]/sync-status/route.ts` | Validates inputs, triggers sync runs via Server Actions, enforces `server-only` Databricks access, polls job status for the browser with run-to-job/repo ownership checks, validates Gold rows with Zod, and manages tag-based caching. |
| **Databricks Jobs API (2.2)** | `lib/databricks/client.ts` | Starts the pipeline job (`/api/2.2/jobs/run-now`) with `repo`, `window_days`, and optional `idempotency_token`; polls run and task states (`/api/2.2/jobs/runs/get`); fetches failed task errors (`/api/2.2/jobs/runs/get-output`). |
| **Databricks SQL API (2.0)** | `lib/databricks/client.ts` | Executes parameterized SQL statements (`/api/2.0/sql/statements`) against the SQL Warehouse with `JSON_ARRAY` inline results, type casting, cold-start polling (default 60s timeout), and cancel-on-timeout behavior. Reads **Gold tables only**. |
| **PySpark Ingestion & Transform** | `databricks/sql/01_bronze_ingestion.py`, `02_silver_transformation.py`, `03_gold_analytics.py` | Fetches public GitHub metadata and default-branch commits, stores immutable raw payloads, normalizes and deduplicates records, computes trustworthy observation bounds, and calculates Health Score v1. |
| **Gold Analytics Tables** | `databricks/sql/create_tables.sql` | Defines the schema contract (`gold_repo_summary` and `gold_daily_activity`) shared between the notebooks and Next.js Zod schemas. |

---

## Data Pipeline

The pipeline processes **one repository per job run** across three Databricks notebooks located in `databricks/sql/`. Schema definitions in [`databricks/sql/create_tables.sql`](./databricks/sql/create_tables.sql) act as the contract, and every notebook casts its writes to match those exact column names and types.

| Notebook | Layer | Tables Written | Responsibilities |
|---|---|---|---|
| [`01_bronze_ingestion.py`](./databricks/sql/01_bronze_ingestion.py) | **Bronze** (raw, append-only) | `bronze_repo`, `bronze_commits`, `bronze_ingestion_runs` | Re-validates `repo` and `window_days` (`1–365`). Reads the GitHub token from Databricks Secrets (`repopulse/github_token`). Aligns `window_start` to `00:00:00` UTC. Calls GitHub REST API (`2022-11-28`) for `/repos/{repo}` and paginated `/repos/{repo}/commits` (`since`, `until`, `per_page=100`, `MAX_PAGES=100` / up to 10,000 commits; handles empty repos on HTTP `409`; retries `5xx` twice). Fetches everything before writing and appends `bronze_ingestion_runs` **last** so a row there marks a complete ingestion. |
| [`02_silver_transformation.py`](./databricks/sql/02_silver_transformation.py) | **Silver** (typed, latest per repo) | `silver_repo`, `silver_commits` | Reads the latest completed `repo` and `commits` ingestion IDs from `bronze_ingestion_runs` (raises `NO_BRONZE_DATA` if missing). Parses raw JSON using explicit Spark schemas, enforces UTC session timezone, trims blank author logins/names to `NULL`, derives `author_key` (`author_login`, else `name:<lowercased author_name>`, else `unknown`), flags `is_merge` (`size(parents) > 1`), truncates commit titles (200 chars, first line) and repo descriptions (300 chars), deduplicates commits on `["repo", "sha"]`, and atomically replaces the repo's rows via Delta `overwrite` + `replaceWhere`. |
| [`03_gold_analytics.py`](./databricks/sql/03_gold_analytics.py) | **Gold** (analytics, latest per repo) | `gold_daily_activity`, `gold_repo_summary` | Reads the latest completed `commits` run, `silver_repo`, and `silver_commits` (raises `NO_BRONZE_DATA` / `NO_SILVER_DATA` if missing). Computes trustworthy observation bounds (`plan_observation`), builds one daily UTC row per observed day bucketed by `authored_at` (filling `0` only for observed days), computes Health Score v1 (`compute_health_score`), and replaces the repo's rows in both Gold tables via Delta `overwrite` + `replaceWhere`. |

### Data-Quality Rules

- **No fabricated zeros:** Days before the repository existed (`repo_created_at`) or before the fetched history begins when the page cap is hit have **no row** in `gold_daily_activity`.
- **Truncation boundary:** Because GitHub's `/commits?since=&until=` paginates by `committer.date`, when `truncated = true`, `observed_start` advances to `oldest_committed_at.date() + 1 day` (falling back to `authored_at` only if all `committed_at` values are null) so the partially fetched boundary day is excluded.
- **Status values (`activity_data_status`):**
  - `ok` — Full observation window available and not truncated (`observed_days >= 14`).
  - `partial` — GitHub page cap (10,000 commits) was reached, so older unobserved days were trimmed (`observed_days >= 14`).
  - `insufficient` — Fewer than `MIN_OBSERVED_DAYS` (`14`) valid UTC days are available.
- **Branch scope:** Commit counts and author metrics reflect the repository's **default branch only**.
- **Pipeline error codes:** Notebooks raise `PipelineError("<CODE>: ...")`, including `INVALID_PARAMETER`, `GITHUB_TOKEN_MISSING`, `REPO_NOT_FOUND`, `GITHUB_TOKEN_INVALID`, `GITHUB_RATE_LIMITED`, `GITHUB_FORBIDDEN`, `NO_BRONZE_DATA`, and `NO_SILVER_DATA`.

---

## Repository Health Score

Health Score **`v1`** (`HEALTH_SCORE_VERSION = "v1"`) is a deterministic **0–100** indicator computed exclusively in [`databricks/sql/03_gold_analytics.py`](./databricks/sql/03_gold_analytics.py) and never recalculated in TypeScript.

- **Score range:** `0–100` (integer, capped with `min(100, recency + consistency + volume + contributors)`)
- **Observation window:** Default **90 days** sent by the web app (`OBSERVATION_WINDOW_DAYS = 90` in [`lib/constants.ts`](./lib/constants.ts)); pipeline parameter accepts `1–365` days.
- **Formula version:** `v1`

### Scoring Factors

| Factor | Maximum Points | Exact Implementation (`03_gold_analytics.py`) |
|---|---:|---|
| **Recency** | 30 | `days_since = max((window_end.date() - last_commit_at.date()).days, 0)`. `0` if `last_commit_at` is `None` or `days_since > 90`; `30` if `days_since <= 7`; otherwise `round(30 * (90 - days_since) / 83)` for `8–90` days. |
| **Consistency** | 30 | `min(30, round(30 * (min(active_days, observed_days) / observed_days) / 0.50))` (50%+ active observed UTC days earns 30 pts). |
| **Volume** | 25 | `commits_per_30d = commits * 30.0 / observed_days`; `min(25, round(25 * log1p(commits_per_30d) / log1p(100)))` (100+ commits per 30 days earns 25 pts). |
| **Contributors** | 15 | `min(15, round(15 * log1p(authors_in_window) / log1p(10)))` (10+ distinct commit authors earns 15 pts). |
| **Total** | **100** | `min(100, recency + consistency + volume + contributors)` |

*Rounding uses Python's standard `round()` (round half to even).*

### Verdict Categories

| Score / Condition | Verdict | Stored Factor Scores |
|---|---|---|
| `80–100` | `Active` | Populated |
| `60–79` | `Healthy` | Populated |
| `35–59` | `Slowing` | Populated |
| `1–34` | `Dormant` | Populated |
| `0` | `Inactive` | Populated |
| `archived = true` | `Archived` | `NULL` (`health_score` and all 4 factors suppressed) |
| `observed_days < 14` or `status = "insufficient"` (non-archived) | `NULL` | `NULL` (`health_score` and all 4 factors suppressed) |

### Edge-Case Handling

- **Archived repositories:** Checked **first**, so archived repositories always receive `health_verdict = "Archived"` with `health_score = NULL` and all factor scores `NULL`, even when `observed_days < 14`.
- **Insufficient data:** Non-archived repositories with fewer than `14` valid UTC observed days (`MIN_OBSERVED_DAYS = 14`) receive `NULL` for `health_score`, `health_verdict`, and all four factors. `health_score_version` remains `"v1"`.
- **Partial windows:** Repositories that hit the 10,000-commit page cap but still have at least `14` valid UTC observed days **are** scored using only those observed days, and the UI displays a partial-window warning.
- **Pre-v1 snapshots:** Rows created before Health Score v1 columns were populated (all health columns `NULL`) render as unscored with a prompt to re-sync.

> **Disclaimer:** Health Score v1 is an **activity-based indicator** derived strictly from default-branch commit metrics. It is **not** a definitive measure of software quality, security, correctness, maintainability, issue triage, PR review responsiveness, release cadence, or maintainer sustainability. Small, focused solo libraries naturally score lower on contributor diversity (up to 15 points).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js `16.5.3` (App Router, `cacheComponents`, `partialPrefetching`), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, shadcn/ui (`base-mira` / `@base-ui/react`), Lucide React, Recharts `3.8.0`, TanStack React Query `5.108.9`, React Hook Form `7.94.0` (`@hookform/resolvers`), Zod `4.6.7`, `next-themes`, `next/font` (Geist & Geist Mono) |
| **Backend / Server-side** | Next.js Server Components, Server Actions (`"use server"`), Route Handlers, `server-only`, `next/cache` (`"use cache"`, `cacheTag`, `cacheLife`, `revalidateTag`, `updateTag`), Databricks REST client (`lib/databricks/client.ts` via native `fetch`), Zod `4.6.7`, `node:crypto` (SHA-256 idempotency token hashing) |
| **Data Engineering** | Databricks Jobs API `2.2`, Databricks serverless Python / PySpark notebooks, Python `requests`, GitHub REST API (`2022-11-28`), Databricks Secrets (`dbutils.secrets`) |
| **Analytics / Storage** | Databricks Unity Catalog, Delta Lake (`Bronze` / `Silver` / `Gold` tables), Databricks SQL Statement Execution API `2.0` |
| **Deployment** | Vercel (live app at [`repopulse.mayank-mm.me`](https://repopulse.mayank-mm.me/); canonical URL handling supports `NEXT_PUBLIC_SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, and `VERCEL_URL`) |
| **Testing & Quality** | Python `unittest` (stdlib pure-function and SQL schema contract tests), Node.js `node:test` + `node:assert/strict` (TypeScript contract and mapper tests with `tests/register-alias.mjs`), ESLint `10` (`eslint-config-next`), TypeScript `tsc --noEmit` |

---

## Getting Started

### 1. Prerequisites

- **Node.js** (verified with `v24.15.0`; required for native TypeScript execution and `node:module` `registerHooks` used by the contract tests)
- **npm** (lockfile: `package-lock.json`; verified with `12.2.3`)
- **Python 3.10+** (verified with `3.12.3`; stdlib only for local pipeline pure-function tests)
- **Databricks workspace** configured as described in [Databricks Setup](#databricks-setup) (required to sync repositories or load live Gold data)

### 2. Clone the Repository

```bash
git clone https://github.com/Mayank9056-MM/repopulse.git
cd repopulse
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Copy the example file into `.env.local` (gitignored) and populate it with your Databricks workspace values:

```bash
cp .env.example .env.local
```

See [Environment Variables](#environment-variables) for every variable and validation rule.

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Run Checks and Production Build

```bash
# Python pure-function & SQL contract tests (no Spark required)
python3 -m unittest discover -s databricks/tests -v

# TypeScript Gold summary contract & mapper tests
node --import ./tests/register-alias.mjs --test tests/repo-contract.test.ts

# Lint & TypeScript typecheck
npm run lint
npx tsc --noEmit

# Production build & start
npm run build
npm run start
```

---

## Environment Variables

Server-side Databricks variables are validated lazily and memoized by Zod in [`lib/env.ts`](./lib/env.ts) (which imports `server-only`). Validation errors report variable names only — never values.

| Variable | Required | Default | Example Placeholder | Purpose |
|---|---|---|---|---|
| `DATABRICKS_HOST` | Yes | — | `https://dbc-xxxxxxxx-xxxx.cloud.databricks.com` | Databricks workspace HTTPS base URL (trailing slashes are stripped). |
| `DATABRICKS_TOKEN` | Yes | — | `dapi_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` | Server-only Databricks bearer token with access to the SQL Warehouse and Jobs API. |
| `DATABRICKS_WAREHOUSE_ID` | Yes | — | `0123456789abcdef` | Databricks SQL Warehouse ID used for Gold table queries. |
| `DATABRICKS_JOB_ID` | Yes | — | `123456789012345` | Numeric positive integer ID of the Databricks Job executing Bronze → Silver → Gold. |
| `DATABRICKS_CATALOG` | Optional | `workspace` | `workspace` | Unity Catalog name (must match `^[A-Za-z_][A-Za-z0-9_]*$`). |
| `DATABRICKS_SCHEMA` | Optional | `repopulse` | `repopulse` | Unity Catalog schema name (must match `^[A-Za-z_][A-Za-z0-9_]*$`). |
| `NEXT_PUBLIC_SITE_URL` | Optional | *(Vercel fallback)* | `https://repopulse.mayank-mm.me` | Explicit canonical site origin read in [`lib/site.ts`](./lib/site.ts) for `metadataBase`, canonical links, `sitemap.xml`, and `robots.txt`. If unset, falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL` (prefixed with `https://`). Not listed in `.env.example` or `lib/env.ts`. |

> **Security note on GitHub credentials:** There is intentionally **no** GitHub token environment variable in Next.js. GitHub API requests run exclusively inside the Databricks Bronze notebook using **Databricks Secrets** (`repopulse` / `github_token`), so GitHub credentials are never stored in Vercel, `.env.local`, or browser code. Never prefix any `DATABRICKS_*` variable with `NEXT_PUBLIC_`.

---

## Databricks Setup

The Databricks workspace requires a one-time manual setup (also summarized in [`databricks/sql/README.md`](./databricks/sql/README.md)):

1. **Catalog & Schema:** Ensure the Unity Catalog catalog and schema exist (default: `workspace.repopulse`).
   - Note: `workspace.repopulse` is currently defined directly in [`databricks/sql/create_tables.sql`](./databricks/sql/create_tables.sql) and in the `CATALOG` / `SCHEMA` constants inside all three notebooks. If you use a different catalog or schema, update those files to match `DATABRICKS_CATALOG` and `DATABRICKS_SCHEMA`.
2. **SQL Warehouse:** Create or choose a SQL Warehouse that the token in `DATABRICKS_TOKEN` can query, and record its ID as `DATABRICKS_WAREHOUSE_ID`.
3. **Create Delta Tables:** Run [`databricks/sql/create_tables.sql`](./databricks/sql/create_tables.sql) in the Databricks SQL editor. This creates (idempotently with `IF NOT EXISTS`):
   - **Bronze:** `bronze_ingestion_runs`, `bronze_repo`, `bronze_commits`
   - **Silver:** `silver_repo`, `silver_commits`
   - **Gold:** `gold_daily_activity`, `gold_repo_summary`
   - If upgrading an existing `gold_repo_summary` table created before Health Score v1, add the 7 `health_*` columns from `create_tables.sql` via `ALTER TABLE workspace.repopulse.gold_repo_summary ADD COLUMNS (...)`.
4. **Configure GitHub Secret:** Create a Databricks secret scope named `repopulse` with key `github_token` containing a read-only fine-grained GitHub personal access token for public repositories.
5. **Import Notebooks:** Import the three Python notebooks from `databricks/sql/` into a workspace folder (for example, `RepoPulse/`):
   - `01_bronze_ingestion.py`
   - `02_silver_transformation.py`
   - `03_gold_analytics.py`
6. **Create the Databricks Job:** Create a job with three **serverless notebook tasks** chained in order, using these exact task keys (expected by [`modules/sync/components/sync-progress.tsx`](./modules/sync/components/sync-progress.tsx)):
   1. `bronze_ingestion` → `01_bronze_ingestion.py`
   2. `silver_transformation` → `02_silver_transformation.py` (depends on `bronze_ingestion`)
   3. `gold_analytics` → `03_gold_analytics.py` (depends on `silver_transformation`)
   - Set **Max concurrent runs:** `1`
   - Set **Retries:** `0` explicitly on each task
   - Define `repo` and `window_days` under **Job parameters** only (do not duplicate them as task-level parameters; the Jobs API rejects job-level and task-level parameters together).
   - Copy the numeric job ID into `DATABRICKS_JOB_ID`.

---

## Technology Implementation Evidence

This section documents how **IBM Bob** and **Databricks** were used to build and power RepoPulse.

### IBM Bob – AI-Assisted Development

IBM Bob IDE and its AI agent were used during development for:

- Understanding the project architecture and data flow across Next.js and Databricks.
- Code generation and implementation assistance.
- Debugging and technical problem-solving.
- Reviewing implementation details and development progress.

Architectural decisions, code review, and validation of the final implementation were carried out by Mayank Mahajan.

#### Architecture & Data-Flow Walkthrough (`Dec 20`)
Prompting IBM Bob in read-only mode to study the repository and trace data flow between GitHub, Databricks, and Next.js.

![IBM Bob IDE explaining the RepoPulse architecture and data flow](./docs/evidence/ibm-bob/bob-project-overview.jpeg)

#### Mid-Development Progress Review (`Dec 25`, `feat/repo-sync-foundation`)
Historical snapshot captured mid-build while planning next steps after the backend/pipeline foundation was committed and before the dashboard UI and read path were completed in later pull requests.

![IBM Bob AI agent reviewing RepoPulse progress on feat/repo-sync-foundation before the UI and read path were built](./docs/evidence/ibm-bob/bob-ai-agent-development.jpeg)

### Databricks – Data Engineering and Analytics

RepoPulse integrates directly with Databricks for ingestion, transformation, storage, and dashboard queries:

- **Databricks Jobs API (`2.2`)** to trigger the three-task pipeline and poll run/task status.
- **Databricks SQL Statement Execution API (`2.0`)** to query Gold tables via parameterized SQL.
- **PySpark notebooks** ([`01_bronze_ingestion.py`](./databricks/sql/01_bronze_ingestion.py), [`02_silver_transformation.py`](./databricks/sql/02_silver_transformation.py), [`03_gold_analytics.py`](./databricks/sql/03_gold_analytics.py)).
- **Bronze → Silver → Gold medallion pipeline** for raw ingestion, deduplication/normalization, and daily aggregation + Health Score `v1`.
- **Unity Catalog Delta tables** (7 tables defined in [`create_tables.sql`](./databricks/sql/create_tables.sql)).

#### Unity Catalog Schema & Tables
Demonstrates the actual `workspace.repopulse` schema in Databricks Unity Catalog containing all seven tables defined in `create_tables.sql` (`bronze_commits`, `bronze_ingestion_runs`, `bronze_repo`, `silver_commits`, `silver_repo`, `gold_daily_activity`, `gold_repo_summary`). On its own, this confirms schema and table provisioning rather than a full job execution.

![Databricks Unity Catalog showing workspace.repopulse with 7 Bronze, Silver, and Gold tables](./docs/evidence/databricks/databricks-catalog.webp)

#### Silver Transformation PySpark Notebook
Shows the `RepoPulse` workspace folder (`01_bronze_ingestion`, `02_silver_transformation`, `03_gold_analytics`) and the `02_silver_transformation` PySpark notebook defining `CATALOG`, `SCHEMA`, `REPO_PATTERN`, and explicit table specs. The checkmark reflects execution of that single setup cell (`<1s`), not an end-to-end pipeline run.

![Databricks workspace displaying the 02_silver_transformation PySpark notebook](./docs/evidence/databricks/databricks-silver-notebook.jpeg)

### Evidence Summary

| Technology | Usage | Evidence |
|---|---|---|
| IBM Bob | AI-assisted development | [`bob-project-overview.jpeg`](./docs/evidence/ibm-bob/bob-project-overview.jpeg), [`bob-ai-agent-development.jpeg`](./docs/evidence/ibm-bob/bob-ai-agent-development.jpeg) |
| Databricks | Data engineering and analytics | [`databricks-catalog.webp`](./docs/evidence/databricks/databricks-catalog.webp), [`databricks-silver-notebook.jpeg`](./docs/evidence/databricks/databricks-silver-notebook.jpeg) |

---

## Project Structure

```text
repopulse/
├── app/
│   ├── (marketing)/page.tsx                    # Landing page (/)
│   ├── (dashboard)/
│   │   ├── layout.tsx                          # Shared dashboard shell
│   │   └── repos/
│   │       ├── page.tsx                        # Tracked repositories directory (/repos)
│   │       └── [owner]/[repo]/
│   │           ├── page.tsx                    # Repository overview & Health Score v1
│   │           └── activity/page.tsx           # Daily UTC charts & audit table
│   ├── api/repos/[owner]/[repo]/sync-status/
│   │   └── route.ts                            # Job status polling & cache invalidation API
│   ├── error.tsx / global-error.tsx / not-found.tsx
│   ├── opengraph-image.tsx / robots.ts / sitemap.ts
│   ├── globals.css                             # Tailwind v4 tokens (dark-first + light)
│   └── layout.tsx                              # Root layout, Geist fonts, ThemeProvider, QueryProvider
├── components/
│   ├── shared/                                 # BrandLogo, SiteHeader, SiteFooter, ThemeToggle, RepoHeader, StatCell, StateView, format.ts
│   ├── theme-provider.tsx
│   └── ui/                                     # shadcn/ui primitives (base-mira)
├── databricks/
│   ├── sql/
│   │   ├── 01_bronze_ingestion.py              # Bronze GitHub ingestion notebook
│   │   ├── 02_silver_transformation.py         # Silver normalization & dedup notebook
│   │   ├── 03_gold_analytics.py                # Gold daily activity & Health Score v1 notebook
│   │   ├── create_tables.sql                   # Canonical Unity Catalog Delta DDL
│   │   └── README.md                           # Pipeline-specific notes
│   ├── tests/test_pipeline_pure.py             # Stdlib Python unit & schema contract tests
│   └── notebooks/                              # Empty placeholder directory
├── docs/
│   ├── evidence/
│   │   ├── databricks/                         # Databricks catalog & PySpark notebook screenshots
│   │   └── ibm-bob/                            # IBM Bob IDE & AI agent screenshots
│   └── screenshots/                            # Live app screenshots used in README
├── lib/
│   ├── databricks/client.ts                    # Server-only SQL Statement & Jobs API 2.2 client
│   ├── env.ts                                  # Lazy Zod server env validation
│   ├── site.ts                                 # Site metadata & canonical URL resolution
│   ├── constants.ts                            # OBSERVATION_WINDOW_DAYS = 90
│   ├── cache-tags.ts / query-keys.ts / dates.ts / action-result.ts
│   └── github/                                 # Currently empty placeholder directory
├── modules/
│   ├── repo/                                   # Validation, schema, repository, mapper, actions, queries, AddRepoForm, HealthScoreCard
│   ├── activity/                               # Schema, repository, mapper, queries, ActivityChart
│   ├── sync/                                   # Schema, repository, mapper, actions, hooks, SyncProgress
│   └── contributors/, health/, issues/, pull-requests/, releases/  # Empty placeholder directories
├── providers/query-provider.tsx                # TanStack Query provider (+ devtools in dev)
├── public/repopulse-brand/                     # Logos, favicons, hero graphics, SVG illustrations, brand docs
├── tests/
│   ├── register-alias.mjs                      # Node ESM hook for @/* & TS path resolution
│   └── repo-contract.test.ts                   # gold_repo_summary SQL/query/Zod/mapper tests
├── .env.example
├── components.json / eslint.config.mjs / next.config.ts / package.json / tsconfig.json
├── LICENSE
└── README.md
```

---

## Testing

`package.json` does not currently define `test` or `typecheck` npm scripts. Run the test and validation suites directly:

| Check | Command | What It Covers |
|---|---|---|
| **Python pipeline tests** | `python3 -m unittest discover -s databricks/tests -v` | Pure-function tests across Bronze parameter parsing/windowing/pagination (including HTTP `409` and page caps), Silver `author_key` normalization, Gold truncation watermarks and Health Score v1 verdicts/suppressions, and DDL-to-notebook schema parity across all 7 tables. |
| **Node contract tests** | `node --import ./tests/register-alias.mjs --test tests/repo-contract.test.ts` | Verifies `gold_repo_summary` column parity across `create_tables.sql`, `SUMMARY_COLUMNS`, and `repoSummaryRowSchema`; checks Health Score mapping, `NULL` pre-resync handling, `Archived` handling, non-GitHub URL stripping, and Zod bounds rejection. |
| **ESLint** | `npm run lint` | Next.js Core Web Vitals and TypeScript lint rules via `eslint-config-next`. |
| **TypeScript** | `npx tsc --noEmit` | Strict static type checking across the app and modules. |

Local checks run without Databricks credentials and pass on Node.js `v24.15.0` and Python `3.12.3`:

- `python3 -m unittest discover -s databricks/tests -v` — 9 tests passing.
- `node --import ./tests/register-alias.mjs --test tests/repo-contract.test.ts` — 5 tests passing *(emits a harmless `MODULE_TYPELESS_PACKAGE_JSON` warning because `package.json` omits `"type": "module"`)*.
- `npm run lint` and `npx tsc --noEmit` — both exit `0`.

End-to-end sync tests and PySpark execution require a live Databricks workspace and are not currently automated in CI.

---

## Deployment

RepoPulse is deployed on **Vercel** at [https://repopulse.mayank-mm.me/](https://repopulse.mayank-mm.me/).

### Vercel Configuration

1. Import `Mayank9056-MM/repopulse` into Vercel using the standard Next.js preset (`npm run build`).
2. Add the server-only environment variables in **Project Settings → Environment Variables**:
   - `DATABRICKS_HOST`
   - `DATABRICKS_TOKEN`
   - `DATABRICKS_WAREHOUSE_ID`
   - `DATABRICKS_JOB_ID`
   - `DATABRICKS_CATALOG` *(optional; defaults to `workspace`)*
   - `DATABRICKS_SCHEMA` *(optional; defaults to `repopulse`)*
3. Set `NEXT_PUBLIC_SITE_URL` to your production origin (for example `https://repopulse.mayank-mm.me`) so `metadataBase`, canonical tags, `robots.txt`, and `sitemap.xml` emit the exact custom domain. If omitted, [`lib/site.ts`](./lib/site.ts) automatically falls back to `VERCEL_PROJECT_PRODUCTION_URL` or `VERCEL_URL`.
4. Ensure your Databricks workspace, SQL Warehouse, Unity Catalog tables, secret `repopulse/github_token`, and Job are provisioned before triggering syncs from the deployed app.

No `vercel.json` or GitHub Actions workflow files exist in the repository today.

---

## Limitations and Future Improvements

### Current Limitations

- **Default-branch commits only:** Feature branches, tags, releases, issues, pull requests, and review turnaround are not ingested or scored.
- **Public repositories only:** There is no user authentication, RBAC, private repository access, or per-user workspace.
- **Fixed 90-day web window:** While the Bronze notebook supports `1–365` days, the Next.js app sends `OBSERVATION_WINDOW_DAYS = 90`.
- **10,000-commit ingestion cap:** `MAX_PAGES = 100` (`per_page = 100`) truncates ultra-active repositories and marks them `partial`.
- **Single-chunk SQL & directory cap:** The SQL client rejects multi-chunk responses (`next_chunk_index`), and `/repos` displays up to 50 repositories ordered by `last_ingested_at DESC`.
- **Hardcoded notebook catalog/schema:** `workspace.repopulse` is set directly in `create_tables.sql` and the three notebooks rather than passed as job parameters.
- **Single-concurrency job runs:** The recommended Databricks job uses `Max concurrent runs: 1`; simultaneous sync requests queue behind active runs, and serverless/warehouse cold starts can take 1–3 minutes.
- **Sequential Gold table updates:** `gold_daily_activity` and `gold_repo_summary` are overwritten one after the other. The Next.js mapper guards against torn reads (`rows.length !== summary.observed_days`), which surfaces an error briefly if queried mid-swap.
- **No automated CI or Databricks IaC:** There are no `.github/workflows` files, Terraform/Asset Bundle configs, or `test`/`typecheck` npm scripts yet.
- **No automatic OS theme sync:** Theme defaults to dark (`enableSystem={false}`) with manual light/dark switching.

### Planned / Unimplemented Areas

The repository contains empty placeholder directories (`modules/contributors/`, `modules/health/`, `modules/issues/`, `modules/pull-requests/`, `modules/releases/`, `lib/github/`, and `databricks/notebooks/`), reflecting areas that are **not yet implemented**:

- Contributor breakdowns and leaderboards beyond distinct author counts.
- Issue triage, pull request lifecycle, and release cadence analytics.
- Expanding Health Score beyond commit-only metrics (e.g., future scoring versions).
- Parameterizing catalog/schema across notebooks and automating Databricks setup (e.g., Databricks Asset Bundles).
- Adding `test`/`typecheck` scripts in `package.json` and automated CI checks.
- Automated background re-sync scheduling and configurable observation windows in the UI.

---

## Contributing

Contributions are welcome!

1. **Fork** the repository on GitHub.
2. **Create a feature branch:**
   ```bash
   git checkout -b feat/your-change
   ```
3. **Make your changes** while keeping SQL schema definitions (`databricks/sql/create_tables.sql`), notebook `SPECS`, and TypeScript/Zod schemas in sync.
4. **Run verification checks:**
   ```bash
   python3 -m unittest discover -s databricks/tests -v
   node --import ./tests/register-alias.mjs --test tests/repo-contract.test.ts
   npm run lint
   npx tsc --noEmit
   npm run build
   ```
5. **Open a pull request** describing the change, motivation, and verification performed.

---

## License and Acknowledgements

This project is released under the **MIT License** — see [`LICENSE`](./LICENSE) for the full text.

Copyright © 2026 **Mayank Mahajan**.

### Acknowledgements

RepoPulse builds on the following open-source tools and platforms:

- [Next.js](https://nextjs.org/) and [React](https://react.dev/)
- [Databricks](https://www.databricks.com/) (PySpark, Delta Lake, Unity Catalog, Jobs & SQL Statement Execution APIs)
- [GitHub REST API](https://docs.github.com/en/rest)
- [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), and [Lucide](https://lucide.dev/)
- [Recharts](https://recharts.org/), [TanStack Query](https://tanstack.com/query), [React Hook Form](https://react-hook-form.com/), and [Zod](https://zod.dev/)
- [Vercel](https://vercel.com/) and [Geist Fonts](https://vercel.com/font)
