import "server-only";
import { z } from "zod";
import { getEnv } from "@/lib/env";

/* -------------------------------------------------------------------------- */
/*  Errors                                                                    */
/* -------------------------------------------------------------------------- */

export type DatabricksErrorKind =
  | "input" //     we refused to send the request
  | "http" //      Databricks answered with a non-2xx status
  | "network" //   could not reach Databricks
  | "timeout" //   request or statement exceeded its deadline
  | "statement" // SQL ran and failed (FAILED / CANCELED / CLOSED)
  | "response" //  answer did not have the shape we expect
  | "limit"; //    result too large for this client

export class DatabricksError extends Error {
  readonly kind: DatabricksErrorKind;
  readonly status?: number;
  readonly code?: string;

  constructor(
    kind: DatabricksErrorKind,
    message: string,
    options: { status?: number; code?: string; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "DatabricksError";
    this.kind = kind;
    this.status = options.status;
    this.code = options.code;
  }
}

/* -------------------------------------------------------------------------- */
/*  HTTP plumbing                                                             */
/* -------------------------------------------------------------------------- */

const REQUEST_TIMEOUT_MS = 20_000;
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function backoffMs(attempt: number): number {
  return 300 * 2 ** attempt + Math.floor(Math.random() * 150);
}

function retryDelayMs(res: Response, attempt: number): number {
  const retryAfter = Number(res.headers.get("retry-after"));
  return Number.isFinite(retryAfter) && retryAfter > 0
    ? Math.min(retryAfter * 1000, 5_000)
    : backoffMs(attempt);
}

async function toHttpError(res: Response): Promise<DatabricksError> {
  let code: string | undefined;
  let message = `Databricks responded with HTTP ${res.status}`;
  try {
    const body = (await res.json()) as { error_code?: unknown; message?: unknown };
    if (typeof body.error_code === "string") code = body.error_code;
    if (typeof body.message === "string") message = body.message.slice(0, 300);
  } catch {
    // body was not JSON; keep the generic message
  }
  if (res.status === 401 || res.status === 403) {
    message += " (check DATABRICKS_TOKEN and its scopes)";
  }
  return new DatabricksError("http", message, { status: res.status, code });
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  /** GET retries on 429/502/503/504 and network errors. POST never retries. */
  retries?: number;
};

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  const { method = "GET", body, retries = method === "GET" ? 2 : 0 } = options;
  const { DATABRICKS_HOST, DATABRICKS_TOKEN } = getEnv();

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${DATABRICKS_HOST}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${DATABRICKS_TOKEN}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (cause) {
      if (attempt < retries) {
        await sleep(backoffMs(attempt));
        continue;
      }
      const timedOut = cause instanceof Error && cause.name === "TimeoutError";
      throw new DatabricksError(
        timedOut ? "timeout" : "network",
        timedOut ? "Request to Databricks timed out" : "Could not reach Databricks",
        { cause },
      );
    }

    if (res.ok) {
      try {
        return await res.json();
      } catch (cause) {
        throw new DatabricksError("response", "Databricks returned invalid JSON", { cause });
      }
    }

    if (RETRYABLE_STATUS.has(res.status) && attempt < retries) {
      await sleep(retryDelayMs(res, attempt));
      continue;
    }
    throw await toHttpError(res);
  }
}

function parseResponse<S extends z.ZodType>(schema: S, data: unknown, what: string): z.output<S> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new DatabricksError("response", `Unexpected ${what} response: ${detail}`);
  }
  return parsed.data;
}

/* -------------------------------------------------------------------------- */
/*  SQL (Statement Execution API)                                             */
/* -------------------------------------------------------------------------- */

export type SqlValue = string | number | boolean | null;
export type SqlTypeName = "STRING" | "BOOLEAN" | "INT" | "BIGINT" | "DOUBLE" | "DATE" | "TIMESTAMP";
export type SqlParam = SqlValue | { value: SqlValue; type: SqlTypeName };

export type SqlColumn = { name: string; type: string };
export type SqlRow = Record<string, SqlValue>;
export type SqlResult = { statementId: string; columns: SqlColumn[]; rows: SqlRow[] };

export type SqlOptions = {
  /** Named parameters. Reference them in SQL as :name. Never concatenate user input. */
  params?: Record<string, SqlParam>;
  /** Total time to wait, including warehouse start-up. Default 60s. */
  timeoutMs?: number;
  /** Server-side row cap. Default 5000. Exceeding it is an error unless allowTruncated. */
  rowLimit?: number;
  allowTruncated?: boolean;
};

const DEFAULT_QUERY_TIMEOUT_MS = 60_000;
const DEFAULT_ROW_LIMIT = 5_000;
const POLL_START_MS = 500;
const POLL_MAX_MS = 3_000;
const PARAM_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

const statementSchema = z.object({
  statement_id: z.string().min(1),
  status: z.object({
    state: z.string(),
    error: z
      .object({ error_code: z.string().optional(), message: z.string().optional() })
      .optional(),
  }),
  manifest: z
    .object({
      schema: z.object({
        columns: z.array(z.object({ name: z.string(), type_name: z.string() })),
      }),
      truncated: z.boolean().optional(),
    })
    .optional(),
  result: z
    .object({
      data_array: z.array(z.array(z.string().nullable())).optional(),
      next_chunk_index: z.number().optional(),
    })
    .optional(),
});

type StatementResponse = z.output<typeof statementSchema>;

function inferType(value: SqlValue): SqlTypeName {
  if (typeof value === "boolean") return "BOOLEAN";
  if (typeof value === "number") return Number.isInteger(value) ? "BIGINT" : "DOUBLE";
  return "STRING";
}

function toStatementParameters(params: Record<string, SqlParam> = {}) {
  return Object.entries(params).map(([name, param]) => {
    if (!PARAM_NAME.test(name)) {
      throw new DatabricksError("input", `Invalid SQL parameter name "${name}"`);
    }
    const typed = typeof param === "object" && param !== null;
    const value = typed ? param.value : param;
    const type = typed ? param.type : inferType(param);
    return { name, value: value === null ? null : String(value), type };
  });
}

/**
 * JSON_ARRAY returns every value as a string (or null). Convert by column type.
 * DATE / TIMESTAMP stay as text on purpose: parse them in the mapper so timezone
 * handling is explicit. Avoid ARRAY/STRUCT/MAP columns in Gold; they stay as text here.
 */
function castValue(raw: string | null, typeName: string, column: string): SqlValue {
  if (raw === null) return null;
  switch (typeName) {
    case "BOOLEAN":
      return raw === "true";
    case "BYTE":
    case "SHORT":
    case "INT":
    case "LONG": {
      const n = Number(raw);
      if (!Number.isSafeInteger(n)) {
        throw new DatabricksError(
          "response",
          `Column "${column}" holds ${raw}, which a JS number cannot represent exactly`,
        );
      }
      return n;
    }
    case "FLOAT":
    case "DOUBLE":
    case "DECIMAL": // fine for scores and ratios; do not use for money
      return Number(raw);
    default:
      return raw;
  }
}

function isInFlight(state: string): boolean {
  return state === "PENDING" || state === "RUNNING";
}

async function cancelStatement(statementId: string): Promise<void> {
  try {
    await request(`/api/2.0/sql/statements/${encodeURIComponent(statementId)}/cancel`, {
      method: "POST",
    });
  } catch {
    // best effort: we are already failing the caller with a timeout
  }
}

function buildResult(response: StatementResponse, options: SqlOptions): SqlResult {
  const columns = (response.manifest?.schema.columns ?? []).map((c) => ({
    name: c.name,
    type: c.type_name,
  }));

  if (response.manifest?.truncated && !options.allowTruncated) {
    throw new DatabricksError(
      "limit",
      "Result was truncated by the row limit. Aggregate in Gold or raise rowLimit.",
    );
  }
  if (response.result?.next_chunk_index !== undefined) {
    throw new DatabricksError(
      "limit",
      "Result spans multiple chunks, which this client does not fetch. Aggregate in Gold.",
    );
  }

  const rows = (response.result?.data_array ?? []).map((cells) => {
    if (cells.length !== columns.length) {
      throw new DatabricksError("response", "Row width does not match the result schema");
    }
    const row: SqlRow = {};
    columns.forEach((col, i) => {
      row[col.name] = castValue(cells[i] ?? null, col.type, col.name);
    });
    return row;
  });

  return { statementId: response.statement_id, columns, rows };
}

/**
 * Run one SQL statement on the configured warehouse and wait for it.
 * Handles warehouse cold starts by polling until `timeoutMs`, then cancels.
 * Default catalog/schema come from env, so SQL can say `FROM gold_daily_activity`.
 */
export async function runSql(statement: string, options: SqlOptions = {}): Promise<SqlResult> {
  const env = getEnv();
  const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_QUERY_TIMEOUT_MS);

  let response = parseResponse(
    statementSchema,
    await request("/api/2.0/sql/statements", {
      method: "POST",
      body: {
        warehouse_id: env.DATABRICKS_WAREHOUSE_ID,
        catalog: env.DATABRICKS_CATALOG,
        schema: env.DATABRICKS_SCHEMA,
        statement,
        parameters: toStatementParameters(options.params),
        format: "JSON_ARRAY",
        disposition: "INLINE",
        row_limit: options.rowLimit ?? DEFAULT_ROW_LIMIT,
        wait_timeout: "10s",
        on_wait_timeout: "CONTINUE",
      },
    }),
    "SQL statement",
  );

  let delay = POLL_START_MS;
  while (isInFlight(response.status.state)) {
    if (Date.now() >= deadline) {
      await cancelStatement(response.statement_id);
      throw new DatabricksError("timeout", "SQL statement did not finish in time (warehouse may be starting)");
    }
    await sleep(delay);
    delay = Math.min(Math.round(delay * 1.5), POLL_MAX_MS);
    response = parseResponse(
      statementSchema,
      await request(`/api/2.0/sql/statements/${encodeURIComponent(response.statement_id)}`),
      "SQL statement",
    );
  }

  const { state, error } = response.status;
  if (state === "SUCCEEDED") return buildResult(response, options);

  throw new DatabricksError(
    "statement",
    error?.message?.slice(0, 300) ?? `SQL statement ended in state ${state}`,
    { code: error?.error_code },
  );
}

/**
 * Run SQL and validate every row against a Zod schema at the boundary.
 * Repositories should call this, so a renamed Gold column fails loudly here.
 */
export async function query<S extends z.ZodType>(
  statement: string,
  rowSchema: S,
  options: SqlOptions = {},
): Promise<z.output<S>[]> {
  const { rows } = await runSql(statement, options);
  return rows.map((row, i) => parseResponse(rowSchema, row, `row ${i}`));
}

/* -------------------------------------------------------------------------- */
/*  Jobs API                                                                  */
/* -------------------------------------------------------------------------- */

export type RunStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";

export type JobRunTask = {
  /** The task's own run id. Use it (not the job run id) to fetch task output. */
  runId: string;
  key: string;
  /** 0 for the first try; higher when the task was retried. */
  attempt: number;
  status: RunStatus;
  startedAt: string | null;
  endedAt: string | null;
};

export type JobRun = {
  runId: string;
  status: RunStatus;
  lifeCycleState: string;
  resultState: string | null;
  message: string;
  startedAt: string | null;
  endedAt: string | null;
  runPageUrl: string | null;
  /** Job parameters resolved from `job_parameters` (using `value`, else `default`). */
  parameters: Record<string, string>;
  tasks: JobRunTask[];
};

const RUN_ID = /^\d{1,18}$/;
const UNSAFE_PARAM_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const runStateSchema = z.object({
  life_cycle_state: z.string(),
  result_state: z.string().optional(),
  state_message: z.string().optional(),
});

const runParameterSchema = z.object({
  name: z.string(),
  value: z.string().optional(),
  default: z.string().optional(),
});

const runSchema = z.object({
  run_id: z.number(),
  job_id: z.number(),
  state: runStateSchema,
  start_time: z.number().optional(),
  end_time: z.number().optional(),
  run_page_url: z.string().optional(),
  job_parameters: z.array(runParameterSchema).optional(),
  tasks: z
    .array(
      z.object({
        run_id: z.number(),
        task_key: z.string(),
        attempt_number: z.number().optional(),
        state: runStateSchema,
        start_time: z.number().optional(),
        end_time: z.number().optional(),
      }),
    )
    .optional(),
});

/**
 * Only SUCCESS / TERMINATED has been observed against a real workspace so far.
 * Other values come from the documented enums. Unknown lifecycle states are
 * reported as "running", so callers must cap how long they poll.
 */
function normalizeStatus(lifeCycle: string, result: string | undefined): RunStatus {
  switch (lifeCycle) {
    case "PENDING":
    case "QUEUED":
    case "BLOCKED":
    case "WAITING_FOR_RETRY":
      return "queued";
    case "RUNNING":
    case "TERMINATING":
      return "running";
    case "TERMINATED":
      if (result === "SUCCESS") return "succeeded";
      if (result === "CANCELED") return "cancelled";
      return "failed";
    case "SKIPPED":
      return "cancelled";
    case "INTERNAL_ERROR":
      return "failed";
    default:
      return "running";
  }
}

// The API reports epoch milliseconds, and 0 for "not yet".
const toIso = (ms: number | undefined): string | null =>
  ms ? new Date(ms).toISOString() : null;

/**
 * Start the pipeline job. Parameters reach the notebooks as job parameters, so the
 * job must define them (e.g. `repo`, `window_days`) and notebooks read them with
 * dbutils.widgets.get(). Pass `idempotencyKey` (max 64 chars) so a double click
 * cannot start two runs.
 */
export async function startJob(
  jobParameters: Record<string, string>,
  options: { idempotencyKey?: string } = {},
): Promise<{ runId: string }> {
  if (options.idempotencyKey && options.idempotencyKey.length > 64) {
    throw new DatabricksError("input", "idempotencyKey must be at most 64 characters");
  }

  const data = await request("/api/2.2/jobs/run-now", {
    method: "POST",
    body: {
      job_id: getEnv().DATABRICKS_JOB_ID,
      job_parameters: jobParameters,
      ...(options.idempotencyKey ? { idempotency_token: options.idempotencyKey } : {}),
    },
  });

  const { run_id } = parseResponse(z.object({ run_id: z.number() }), data, "run-now");
  return { runId: String(run_id) };
}

export async function getRun(runId: string): Promise<JobRun> {
  if (!RUN_ID.test(runId)) {
    throw new DatabricksError("input", "runId must be numeric");
  }

  const data = parseResponse(
    runSchema,
    await request(`/api/2.2/jobs/runs/get?${new URLSearchParams({ run_id: runId })}`),
    "run",
  );

  // run ids arrive from the browser; never expose runs of other jobs in the workspace
  if (data.job_id !== getEnv().DATABRICKS_JOB_ID) {
    throw new DatabricksError("input", "Run does not belong to the sync job");
  }

  const parameters: Record<string, string> = {};
  for (const param of data.job_parameters ?? []) {
    if (UNSAFE_PARAM_KEYS.has(param.name)) continue;
    const value = param.value ?? param.default;
    if (value !== undefined) parameters[param.name] = value;
  }

  return {
    runId: String(data.run_id),
    status: normalizeStatus(data.state.life_cycle_state, data.state.result_state),
    lifeCycleState: data.state.life_cycle_state,
    resultState: data.state.result_state ?? null,
    message: data.state.state_message ?? "",
    startedAt: toIso(data.start_time),
    endedAt: toIso(data.end_time),
    runPageUrl: data.run_page_url ?? null,
    parameters,
    tasks: latestAttempts(
      (data.tasks ?? []).map((task) => ({
        runId: String(task.run_id),
        key: task.task_key,
        attempt: task.attempt_number ?? 0,
        status: normalizeStatus(task.state.life_cycle_state, task.state.result_state),
        startedAt: toIso(task.start_time),
        endedAt: toIso(task.end_time),
      })),
    ),
  };
}

/**
 * A retried task appears once per attempt with the same task_key. Keep the latest
 * attempt only, so the UI shows one entry per stage and its current state.
 */
function latestAttempts(tasks: JobRunTask[]): JobRunTask[] {
  const byKey = new Map<string, JobRunTask>();
  for (const task of tasks) {
    const current = byKey.get(task.key);
    if (!current || task.attempt > current.attempt) byKey.set(task.key, task);
  }
  return [...byKey.values()];
}

export type RunOutput = {
  /** First line of the notebook exception, e.g. "Exception: REPO_NOT_FOUND: ...". Capped at 500 chars. */
  error: string | null;
  /** Value passed to dbutils.notebook.exit(), if any. */
  result: string | null;
};

const outputSchema = z.object({
  metadata: z.object({ job_id: z.number() }),
  error: z.string().optional(),
  notebook_output: z.object({ result: z.string().optional() }).optional(),
});

/**
 * Output of ONE task run (pass JobRunTask.runId, not the job run id). The failure
 * reason of a notebook lives here; runs/get only says "Workload failed". The
 * traceback (error_trace) is deliberately ignored: it holds internals and ANSI codes.
 */
export async function getRunOutput(taskRunId: string): Promise<RunOutput> {
  if (!RUN_ID.test(taskRunId)) {
    throw new DatabricksError("input", "taskRunId must be numeric");
  }

  const data = parseResponse(
    outputSchema,
    await request(`/api/2.2/jobs/runs/get-output?${new URLSearchParams({ run_id: taskRunId })}`),
    "run output",
  );

  if (data.metadata.job_id !== getEnv().DATABRICKS_JOB_ID) {
    throw new DatabricksError("input", "Run does not belong to the sync job");
  }

  return {
    error: data.error ? data.error.slice(0, 500) : null,
    result: data.notebook_output?.result ?? null,
  };
}