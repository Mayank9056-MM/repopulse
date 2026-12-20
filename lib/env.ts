import "server-only";
import { z } from "zod";

/**
 * Server-side environment. Nothing here may be prefixed with NEXT_PUBLIC_.
 *
 * Deliberately NOT here: a GitHub token. Ingestion runs inside the Databricks
 * notebook, so Next.js never calls GitHub for data.
 */

// Unity Catalog identifiers are interpolated nowhere; they are sent as the
// request's `catalog`/`schema` fields. The regex is still a cheap safety net.
const identifier = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "must be a plain identifier (letters, digits, _)");

const serverEnvSchema = z.object({
  DATABRICKS_HOST: z
    .url()
    .refine((v) => v.startsWith("https://"), "must start with https://")
    .transform((v) => v.replace(/\/+$/, "")),
  DATABRICKS_TOKEN: z.string().min(1, "is required"),
  DATABRICKS_WAREHOUSE_ID: z.string().min(1, "is required"),
  DATABRICKS_JOB_ID: z.coerce.number().int().positive(),
  DATABRICKS_CATALOG: identifier.default("workspace"),
  DATABRICKS_SCHEMA: identifier.default("repopulse"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/**
 * Parsed lazily and memoized, so `next build` does not fail on pages that never
 * touch Databricks. Error messages list the failing variable names only, never
 * their values.
 */
export function getEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}\nSee .env.example.`);
  }

  cached = parsed.data;
  return cached;
}