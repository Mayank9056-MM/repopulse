"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { formatDate, formatNumber, formatShortDay } from "@/components/shared/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import type { ActivityDto } from "../activity.schema";

function ActivityTooltip({
  active,
  payload,
  label,
  metricLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ value?: number }>;
  label?: string;
  metricLabel: string;
}) {
  if (!active || !payload?.length || !label) return null;
  const rawValue = payload[0]?.value;
  return (
    <div className="rounded-lg border border-border-strong/60 bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-foreground">{formatDate(label)} · UTC</p>
      <div className="mt-1.5 flex items-center justify-between gap-5">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2 rounded-[2px] bg-emerald-accent" aria-hidden="true" />
          {metricLabel}
        </span>
        <span className="font-semibold text-foreground tabular-nums">
          {typeof rawValue === "number" ? formatNumber(rawValue) : "—"}
        </span>
      </div>
    </div>
  );
}

export function ActivityChart({
  title,
  description,
  days,
  metric,
  label,
}: {
  title: string;
  description: string;
  days: ActivityDto["days"];
  metric: "commits" | "authors";
  label: string;
}) {
  const config = {
    [metric]: {
      label,
      color: "var(--chart-1)",
    },
  } satisfies ChartConfig;

  return (
    <Card className="gap-0 border-border bg-card py-0">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/70 px-6 py-5">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            {title}
          </CardTitle>
          <CardDescription className="text-[13px] text-muted-foreground">
            {description}
          </CardDescription>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span className="size-2 rounded-[2px] bg-emerald-accent" aria-hidden="true" />
          <span>{label}</span>
        </div>
      </CardHeader>
      <CardContent className="px-4 py-5 sm:px-6">
        <ChartContainer config={config} className="aspect-auto h-56 w-full sm:h-64">
          <BarChart data={days} accessibilityLayer margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
            <XAxis
              dataKey="day"
              tickFormatter={formatShortDay}
              minTickGap={32}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "var(--font-sans)" }}
            />
            <YAxis
              allowDecimals={false}
              width={40}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "var(--font-sans)" }}
            />
            <ChartTooltip
              cursor={{ fill: "var(--elevated)", opacity: 0.65 }}
              content={<ActivityTooltip metricLabel={label} />}
            />
            <Bar
              dataKey={metric}
              fill={`var(--color-${metric})`}
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
