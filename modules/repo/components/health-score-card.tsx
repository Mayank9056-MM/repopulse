import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DataStatus, HealthDto, HealthVerdict, ObservationDto } from "../repo.schema";

const FACTORS = [
  { key: "recency", label: "Recent commits", max: 30, hint: "Days since last commit in window" },
  { key: "consistency", label: "Active-day consistency", max: 30, hint: "Share of observed days with commits" },
  { key: "volume", label: "Commit volume", max: 25, hint: "Log-scaled 30-day commit rate" },
  { key: "contributors", label: "Contributors", max: 15, hint: "Log-scaled distinct authors" },
] as const;

function verdictVariant(verdict: HealthVerdict): "default" | "secondary" | "outline" | "destructive" {
  if (verdict === "Active" || verdict === "Healthy") return "default";
  if (verdict === "Slowing") return "secondary";
  if (verdict === "Inactive") return "destructive";
  return "outline";
}

export function HealthScoreCard({
  health,
  observation,
  status,
}: {
  health: HealthDto;
  observation: ObservationDto;
  status: DataStatus;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex flex-wrap items-center gap-2">
            Health score
            {health.verdict && (
              <Badge variant={verdictVariant(health.verdict)}>{health.verdict}</Badge>
            )}
          </CardTitle>
          <CardDescription>
            Based on default-branch commits across {observation.observedDays} observed{" "}
            {observation.observedDays === 1 ? "day" : "days"}
            {health.version ? ` · Formula ${health.version}` : ""}
          </CardDescription>
        </div>
        <div className="text-right font-mono tabular-nums">
          {health.score !== null ? (
            <div className="flex items-baseline justify-end gap-1">
              <span className="text-3xl font-semibold tracking-tight text-foreground">
                {health.score}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">Unscored</span>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {health.verdict === "Archived" ? (
          <p className="text-sm text-muted-foreground">
            This repository is archived on GitHub, so RepoPulse classifies it separately instead of assigning a numeric health score.
          </p>
        ) : observation.observedDays < 14 || status === "insufficient" ? (
          <p className="text-sm text-muted-foreground">
            Score withheld: fewer than 14 valid UTC days were observed ({observation.observedDays}{" "}
            {observation.observedDays === 1 ? "day" : "days"} available). Missing history is never treated as zero activity.
          </p>
        ) : health.score === null || !health.factors ? (
          <p className="text-sm text-muted-foreground">
            Health score is not yet available for this snapshot. Re-sync this repository after deploying Health Score v1 to compute it.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2" aria-label="Health score factor breakdown">
            {FACTORS.map(({ key, label, max, hint }) => {
              const value = health.factors ? health.factors[key] : 0;
              const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
              return (
                <li key={key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">{label}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {value} / {max}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={max}
                    aria-valuenow={value}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">{hint}</p>
                </li>
              );
            })}
          </ul>
        )}

        {status === "partial" && health.score !== null && (
          <p className="text-xs text-muted-foreground">
            Partial window: GitHub&apos;s page cap was reached, so this score reflects only the valid observed days above.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
