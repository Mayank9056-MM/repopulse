"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { ActivityDto } from "../activity.schema";

export function ActivityChart({ title, days, metric, label }: {
  title: string; days: ActivityDto["days"]; metric: "commits" | "authors"; label: string;
}) {
  const config = { [metric]: { label, color: "var(--primary)" } } satisfies ChartConfig;
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <BarChart data={days} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} minTickGap={32} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey={metric} fill={`var(--color-${metric})`} radius={2} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
