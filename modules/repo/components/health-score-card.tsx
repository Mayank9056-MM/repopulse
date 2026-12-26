import {
  ActivityIcon,
  AlertCircleIcon,
  ArchiveIcon,
  CheckCircle2Icon,
  CircleDashedIcon,
  InfoIcon,
  MinusCircleIcon,
  TrendingDownIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DataStatus, HealthDto, HealthVerdict, ObservationDto } from "../repo.schema";

const FACTORS = [
  {
    key: "recency",
    label: "Recent commits",
    max: 30,
    hint: "Full points within 7 days; decays linearly to 0 at 90 days.",
  },
  {
    key: "consistency",
    label: "Active-day consistency",
    max: 30,
    hint: "Share of observed days with commits; 50%+ earns full points.",
  },
  {
    key: "volume",
    label: "Commit volume",
    max: 25,
    hint: "Log-scaled 30-day rate; 100+ commits/30d earns full points.",
  },
  {
    key: "contributors",
    label: "Contributors",
    max: 15,
    hint: "Log-scaled distinct authors; 10+ authors earns full points.",
  },
] as const;

const VERDICT_META: Record<
  HealthVerdict,
  { className: string; icon: typeof CheckCircle2Icon }
> = {
  Active: {
    className: "border-emerald-accent/35 bg-emerald-accent/10 text-emerald-accent",
    icon: ActivityIcon,
  },
  Healthy: {
    className: "border-primary/45 bg-primary/15 text-emerald-accent",
    icon: CheckCircle2Icon,
  },
  Slowing: {
    className: "border-warning/35 bg-warning/10 text-warning",
    icon: TrendingDownIcon,
  },
  Dormant: {
    className: "border-border-strong/60 bg-elevated text-muted-foreground",
    icon: CircleDashedIcon,
  },
  Inactive: {
    className: "border-destructive/35 bg-destructive/10 text-destructive",
    icon: MinusCircleIcon,
  },
  Archived: {
    className: "border-warning/40 bg-warning/10 text-warning",
    icon: ArchiveIcon,
  },
};

export function VerdictBadge({ verdict }: { verdict: HealthVerdict }) {
  const meta = VERDICT_META[verdict];
  const Icon = meta.icon;
  return (
    <Badge
      variant="outline"
      className={cn("h-6 gap-1.5 rounded-full px-2.5 text-xs font-medium", meta.className)}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {verdict}
    </Badge>
  );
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
  const scorePct = health.score !== null ? Math.max(0, Math.min(100, health.score)) : 0;

  return (
    <Card className="gap-0 border-border bg-card py-0">
      <CardHeader className="flex flex-col gap-5 border-b border-border/80 px-6 py-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="text-[15px] font-medium text-muted-foreground">
              Repository health
            </CardTitle>
            {health.verdict && <VerdictBadge verdict={health.verdict} />}
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="Health score methodology"
                    className="inline-flex rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  />
                }
              >
                <InfoIcon className="size-4" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs leading-relaxed">
                Calculated in Databricks PySpark Gold from default-branch commits only: Recency
                (30), Consistency (30), Volume (25), Contributors (15). Archived repos and windows
                under 14 observed UTC days never receive a numeric score.
              </TooltipContent>
            </Tooltip>
          </div>
          <p className="text-[13px] text-muted-foreground">
            PySpark Gold across {observation.observedDays} observed{" "}
            {observation.observedDays === 1 ? "day" : "days"}
            {health.version ? (
              <>
                {" · "}
                <span className="font-mono text-xs">{health.version}</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          {health.score !== null ? (
            <>
              <div className="flex items-baseline gap-1.5 font-sans tabular-nums">
                <span className="text-5xl leading-none font-semibold tracking-[-0.04em] text-foreground sm:text-[56px]">
                  {health.score}
                </span>
                <span className="text-sm font-medium text-muted-foreground">/ 100</span>
              </div>
              <div
                role="progressbar"
                aria-label="Overall health score"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={health.score}
                className="h-1.5 w-44 overflow-hidden rounded-full bg-elevated sm:w-52"
              >
                <div
                  className="h-full rounded-full bg-emerald-accent transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${scorePct}%` }}
                />
              </div>
            </>
          ) : (
            <span className="rounded-md border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-muted-foreground">
              {health.verdict === "Archived" ? "Archived on GitHub" : "Score unavailable"}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {health.verdict === "Archived" ? (
          <p className="flex items-start gap-2.5 px-6 py-5 text-sm leading-relaxed text-muted-foreground">
            <ArchiveIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              This repository is archived on GitHub, so RepoPulse classifies it separately instead
              of assigning a numeric maintenance score.
            </span>
          </p>
        ) : observation.observedDays < 14 || status === "insufficient" ? (
          <p className="flex items-start gap-2.5 px-6 py-5 text-sm leading-relaxed text-muted-foreground">
            <AlertCircleIcon
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span>
              Score withheld: fewer than 14 valid UTC days were observed ({observation.observedDays}{" "}
              {observation.observedDays === 1 ? "day" : "days"} available). Missing history is never
              treated as zero activity.
            </span>
          </p>
        ) : health.score === null || !health.factors ? (
          <p className="flex items-start gap-2.5 px-6 py-5 text-sm leading-relaxed text-muted-foreground">
            <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              Health score is not yet available for this snapshot. Re-sync this repository after
              deploying Health Score v1 to compute it.
            </span>
          </p>
        ) : (
          <ul
            className="grid divide-y divide-border/80 sm:grid-cols-2 sm:divide-y-0"
            aria-label="Health score factor breakdown"
          >
            {FACTORS.map(({ key, label, max, hint }, idx) => {
              const value = health.factors ? health.factors[key] : 0;
              const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
              return (
                <li
                  key={key}
                  className={cn(
                    "flex flex-col gap-2.5 px-6 py-5",
                    idx >= 2 && "sm:border-t sm:border-border/80",
                    idx % 2 === 1 && "sm:border-l sm:border-border/80",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-foreground">{label}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      <span className="text-foreground">{value}</span> / {max}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={max}
                    aria-valuenow={value}
                    className="h-1 w-full overflow-hidden rounded-full bg-elevated"
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
                </li>
              );
            })}
          </ul>
        )}

        {status === "partial" && health.score !== null && (
          <p className="border-t border-border/80 px-6 py-3 text-xs text-muted-foreground">
            Partial window: GitHub&apos;s page cap was reached, so this score reflects only the
            valid observed UTC days above.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
