/** Databricks DATE values ("2026-12-21") are day keys: keep them as strings, never pass them through Date. */
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Normalise a Databricks TIMESTAMP string (ISO 8601, UTC) to a canonical ISO string. Throws on garbage. */
export function toIsoString(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Unparseable timestamp from Databricks: ${JSON.stringify(value.slice(0, 40))}`);
  }
  return date.toISOString();
}