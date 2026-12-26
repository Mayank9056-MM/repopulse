"""Pure-function unit tests for the Databricks medallion notebooks.

Runs with Python stdlib only (no Spark or Databricks access required):
    python3 -m unittest discover -s databricks/tests -v
"""

from __future__ import annotations

import re
import sys
import types
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

SQL_DIR = Path(__file__).resolve().parent.parent / "sql"


class _Expr:
    """Minimal symbolic expression recorder so build_silver_commits can be inspected without Spark."""

    def __init__(self, op: str, *args):
        self.op = op
        self.args = args

    def alias(self, name: str) -> "_Expr":
        return _Expr("alias", name, self)

    def isNotNull(self) -> "_Expr":
        return _Expr("isNotNull", self)

    def getItem(self, idx: int) -> "_Expr":
        return _Expr("getItem", idx, self)

    def __gt__(self, other) -> "_Expr":
        return _Expr("gt", self, other)

    def __repr__(self) -> str:
        return f"{self.op}({', '.join(repr(a) for a in self.args)})"


class _StubFunctions:
    @staticmethod
    def col(name: str) -> _Expr:
        return _Expr("col", name)

    @staticmethod
    def lit(value) -> _Expr:
        return _Expr("lit", value)

    @staticmethod
    def trim(expr: _Expr) -> _Expr:
        return _Expr("trim", expr)

    @staticmethod
    def nullif(left: _Expr, right: _Expr) -> _Expr:
        return _Expr("nullif", left, right)

    @staticmethod
    def lower(expr: _Expr) -> _Expr:
        return _Expr("lower", expr)

    @staticmethod
    def concat(*exprs: _Expr) -> _Expr:
        return _Expr("concat", *exprs)

    @staticmethod
    def coalesce(*exprs: _Expr) -> _Expr:
        return _Expr("coalesce", *exprs)

    @staticmethod
    def from_json(col_name: str, schema: str) -> _Expr:
        return _Expr("from_json", col_name, schema)

    @staticmethod
    def split(expr: _Expr, pattern: str) -> _Expr:
        return _Expr("split", expr, pattern)

    @staticmethod
    def substring(expr: _Expr, start: int, length: int) -> _Expr:
        return _Expr("substring", expr, start, length)

    @staticmethod
    def to_timestamp(col_name: str) -> _Expr:
        return _Expr("to_timestamp", col_name)

    @staticmethod
    def size(col_name: str) -> _Expr:
        return _Expr("size", col_name)


class _SymbolicDF:
    def __init__(self, selects=()):
        self.selects = list(selects)

    def select(self, *cols):
        return _SymbolicDF(cols)

    def where(self, _cond):
        return self

    def dropDuplicates(self, _cols):
        return self


def _load_pure_cell(filename: str) -> dict:
    """Execute only the `[pure]` cell of a Databricks notebook with stubbed pyspark."""
    src = (SQL_DIR / filename).read_text(encoding="utf-8")
    cells = src.split("# COMMAND ----------")
    pure_cells = [cell for cell in cells if "# [pure]" in cell]
    if len(pure_cells) != 1:
        raise AssertionError(f"Expected exactly 1 # [pure] cell in {filename}, found {len(pure_cells)}")

    # Install lightweight pyspark stub only when real pyspark is unavailable.
    injected = False
    if "pyspark" not in sys.modules:
        pyspark_mod = types.ModuleType("pyspark")
        sql_mod = types.ModuleType("pyspark.sql")
        sql_mod.functions = _StubFunctions
        pyspark_mod.sql = sql_mod
        sys.modules["pyspark"] = pyspark_mod
        sys.modules["pyspark.sql"] = sql_mod
        sys.modules["pyspark.sql.functions"] = _StubFunctions
        injected = True

    namespace: dict = {}
    try:
        exec(compile(pure_cells[0], filename, "exec"), namespace)
    finally:
        if injected:
            sys.modules.pop("pyspark.sql.functions", None)
            sys.modules.pop("pyspark.sql", None)
            sys.modules.pop("pyspark", None)
    return namespace


def _parse_sql_table_columns(table_name: str) -> list[tuple[str, str]]:
    sql = (SQL_DIR / "create_tables.sql").read_text(encoding="utf-8")
    pattern = re.compile(
        rf"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+\S+\.{re.escape(table_name)}\s*\((.*?)\);",
        re.DOTALL | re.IGNORECASE,
    )
    match = pattern.search(sql)
    if not match:
        raise AssertionError(f"Table {table_name} not found in create_tables.sql")
    cols: list[tuple[str, str]] = []
    for raw_line in match.group(1).splitlines():
        line = raw_line.strip().rstrip(",")
        if not line or line.startswith("--"):
            continue
        parts = line.split()
        cols.append((parts[0], parts[1].lower()))
    return cols


def _eval_sql_expr(expr, row: dict):
    """Evaluate the subset of Spark SQL expressions emitted by build_silver_commits."""
    if not isinstance(expr, _Expr):
        return expr
    op, args = expr.op, expr.args
    if op == "alias":
        return _eval_sql_expr(args[1], row)
    if op == "col":
        return row.get(args[0])
    if op == "lit":
        return args[0]
    if op == "trim":
        v = _eval_sql_expr(args[0], row)
        return None if v is None else v.strip()
    if op == "nullif":
        left = _eval_sql_expr(args[0], row)
        right = _eval_sql_expr(args[1], row)
        return None if left == right else left
    if op == "lower":
        v = _eval_sql_expr(args[0], row)
        return None if v is None else v.lower()
    if op == "concat":
        vals = [_eval_sql_expr(a, row) for a in args]
        return None if any(v is None for v in vals) else "".join(vals)
    if op == "coalesce":
        for a in args:
            v = _eval_sql_expr(a, row)
            if v is not None:
                return v
        return None
    raise AssertionError(f"Unsupported op in test evaluator: {op}")


class _FakeResponse:
    def __init__(self, status_code: int, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


class _FakeClient:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls: list[tuple[str, dict]] = []

    def get(self, path: str, params=None):
        self.calls.append((path, dict(params or {})))
        return self.responses.pop(0)


BRONZE = _load_pure_cell("01_bronze_ingestion.py")
SILVER = _load_pure_cell("02_silver_transformation.py")
GOLD = _load_pure_cell("03_gold_analytics.py")


class BronzePureTests(unittest.TestCase):
    def test_parse_parameters_valid_and_invalid(self):
        self.assertEqual(BRONZE["parse_parameters"](" Vercel/Next.js ", "90"), ("vercel/next.js", 90))
        for bad_repo, bad_days in [
            ("", "90"),
            ("owner/..", "90"),
            ("bad/repo/extra", "90"),
            ("owner/repo", "0"),
            ("owner/repo", "366"),
            ("owner/repo", "abc"),
        ]:
            with self.assertRaises(BRONZE["PipelineError"]):
                BRONZE["parse_parameters"](bad_repo, bad_days)

    def test_compute_window_aligns_start_to_utc_midnight(self):
        now = datetime(2026, 12, 26, 15, 30, 45, tzinfo=timezone.utc)
        start, end = BRONZE["compute_window"](now, 90)
        self.assertEqual(start, datetime(2026, 9, 28, 0, 0, 0, tzinfo=timezone.utc))
        self.assertEqual(end, now)

    def test_fetch_commits_passes_since_and_until_and_paginates(self):
        page1 = [{"sha": f"{i}"} for i in range(100)]
        page2 = [{"sha": "100"}]
        client = _FakeClient([_FakeResponse(200, page1), _FakeResponse(200, page2)])
        commits, pages, truncated = BRONZE["fetch_commits"](
            client,
            "vercel/next.js",
            "2026-09-28T00:00:00Z",
            "2026-12-26T15:30:45Z",
            max_pages=5,
        )
        self.assertEqual(len(commits), 101)
        self.assertEqual(pages, 2)
        self.assertFalse(truncated)
        self.assertEqual(
            client.calls[0][1],
            {
                "since": "2026-09-28T00:00:00Z",
                "until": "2026-12-26T15:30:45Z",
                "per_page": 100,
                "page": 1,
            },
        )
        self.assertEqual(client.calls[1][1]["page"], 2)

    def test_fetch_commits_handles_empty_repo_and_page_cap(self):
        empty_client = _FakeClient([_FakeResponse(409, {})])
        self.assertEqual(
            BRONZE["fetch_commits"](empty_client, "org/empty", "2026-09-28T00:00:00Z", "2026-12-26T00:00:00Z"),
            ([], 1, False),
        )
        full_pages = [_FakeResponse(200, [{"sha": f"{p}-{i}"} for i in range(100)]) for p in range(2)]
        capped_client = _FakeClient(full_pages)
        commits, pages, truncated = BRONZE["fetch_commits"](
            capped_client, "org/busy", "2026-09-28T00:00:00Z", "2026-12-26T00:00:00Z", max_pages=2
        )
        self.assertEqual((len(commits), pages, truncated), (200, 2, True))


class SilverPureTests(unittest.TestCase):
    def test_author_key_maps_blank_names_and_logins_to_unknown(self):
        df = SILVER["build_silver_commits"](_SymbolicDF())
        by_alias = {col.args[0]: col for col in df.selects if isinstance(col, _Expr) and col.op == "alias"}
        author_key_expr = by_alias["author_key"]
        author_name_expr = by_alias["author_name"]
        author_login_expr = by_alias["author_login"]

        # Blank/whitespace login and name must resolve to "unknown", never "name:".
        cases = [
            ({"c.author.login": None, "c.commit.author.name": ""}, "unknown", None, None),
            ({"c.author.login": "   ", "c.commit.author.name": "  \t "}, "unknown", None, None),
            ({"c.author.login": None, "c.commit.author.name": "  Alice  "}, "name:alice", "Alice", None),
            ({"c.author.login": "  octocat ", "c.commit.author.name": "The Octocat"}, "octocat", "The Octocat", "octocat"),
        ]
        for row, expected_key, expected_name, expected_login in cases:
            self.assertEqual(_eval_sql_expr(author_key_expr, row), expected_key)
            self.assertEqual(_eval_sql_expr(author_name_expr, row), expected_name)
            self.assertEqual(_eval_sql_expr(author_login_expr, row), expected_login)


class GoldPureTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 26, 12, 0, tzinfo=timezone.utc)
        self.window_start = (self.now - timedelta(days=89)).replace(hour=0, minute=0, second=0, microsecond=0)

    def test_plan_observation_uses_committed_at_for_truncation_watermark(self):
        # Simulate a rebased commit whose authored_at was months ago while committed_at is Dec 10.
        oldest_committed_at = datetime(2026, 12, 10, 8, 0, tzinfo=timezone.utc)
        start, observed_days, status = GOLD["plan_observation"](
            self.window_start,
            self.now,
            datetime(2020, 1, 1, tzinfo=timezone.utc),
            truncated=True,
            oldest_committed_at=oldest_committed_at,
        )
        self.assertEqual(start, datetime(2026, 12, 11, tzinfo=timezone.utc).date())
        self.assertEqual(observed_days, 16)
        self.assertEqual(status, "partial")

    def test_plan_observation_young_repo_and_same_day_burst(self):
        # 10-day-old repo -> insufficient
        start, obs, status = GOLD["plan_observation"](
            self.window_start, self.now, datetime(2026, 12, 17, 0, 0, tzinfo=timezone.utc), False, None
        )
        self.assertEqual((start, obs, status), (datetime(2026, 12, 17).date(), 10, "insufficient"))

        # Truncated with oldest committed_at on window_end -> 0 observed days, empty date_range
        start2, obs2, status2 = GOLD["plan_observation"](
            self.window_start, self.now, datetime(2020, 1, 1, tzinfo=timezone.utc), True, self.now
        )
        self.assertEqual((obs2, status2), (0, "insufficient"))
        self.assertEqual(GOLD["date_range"](start2, self.now.date()), [])

    def test_health_score_verdicts_and_suppressions(self):
        fn = GOLD["compute_health_score"]

        # Active
        active = fn(self.now, 90, "ok", False, 900, 90, 80, self.now)
        self.assertEqual(active["health_score"], 100)
        self.assertEqual(active["health_verdict"], "Active")
        self.assertEqual(active["health_score_version"], "v1")

        # Healthy
        healthy = fn(self.now, 90, "ok", False, 30, 20, 2, self.now - timedelta(days=3))
        self.assertEqual(healthy["health_verdict"], "Healthy")
        self.assertGreaterEqual(healthy["health_score"], 60)
        self.assertLess(healthy["health_score"], 80)

        # Slowing
        slowing = fn(self.now, 90, "ok", False, 15, 8, 2, self.now - timedelta(days=35))
        self.assertEqual(slowing["health_verdict"], "Slowing")
        self.assertGreaterEqual(slowing["health_score"], 35)
        self.assertLess(slowing["health_score"], 60)

        # Dormant
        dormant = fn(self.now, 90, "ok", False, 1, 1, 1, self.now - timedelta(days=88))
        self.assertEqual(dormant["health_verdict"], "Dormant")
        self.assertGreater(dormant["health_score"], 0)
        self.assertLess(dormant["health_score"], 35)

        # Inactive (zero commits)
        inactive = fn(self.now, 90, "ok", False, 0, 0, 0, None)
        self.assertEqual(inactive["health_score"], 0)
        self.assertEqual(inactive["health_verdict"], "Inactive")

        # Archived (score suppressed, verdict Archived — even with <14 observed days)
        for obs, status in [(90, "ok"), (5, "insufficient")]:
            archived = fn(self.now, obs, status, True, 200, 5, 10, self.now)
            self.assertIsNone(archived["health_score"])
            self.assertIsNone(archived["health_recency_score"])
            self.assertEqual(archived["health_verdict"], "Archived")

        # Insufficient (< 14 days, non-archived -> score and verdict suppressed)
        insuff = fn(self.now, 13, "insufficient", False, 50, 13, 5, self.now)
        self.assertIsNone(insuff["health_score"])
        self.assertIsNone(insuff["health_verdict"])
        self.assertIsNone(insuff["health_volume_score"])

        # Boundary: exactly 14 observed days with partial status IS scored
        partial = fn(self.now, 14, "partial", False, 14, 7, 3, self.now)
        self.assertIsNotNone(partial["health_score"])
        self.assertEqual(
            partial["health_score"],
            partial["health_recency_score"]
            + partial["health_consistency_score"]
            + partial["health_volume_score"]
            + partial["health_contributors_score"],
        )

        # Future commit timestamp (clock skew) clamps days_since to 0 and stays deterministic
        skewed = fn(self.now, 90, "ok", False, 30, 15, 2, self.now + timedelta(days=5))
        self.assertEqual(skewed["health_recency_score"], 30)
        self.assertEqual(skewed, fn(self.now, 90, "ok", False, 30, 15, 2, self.now + timedelta(days=5)))


class SchemaContractTests(unittest.TestCase):
    def test_notebook_specs_match_create_tables_sql(self):
        all_specs = {**BRONZE["SPECS"], **SILVER["SPECS"], **GOLD["SPECS"]}
        for table_name, spec in all_specs.items():
            with self.subTest(table=table_name):
                self.assertEqual(spec, _parse_sql_table_columns(table_name))


if __name__ == "__main__":
    unittest.main()
