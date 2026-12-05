"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export interface DailyMetricPoint {
  label: string;
  value: number;
}

interface AuditTrendCardProps {
  title: string;
  subtitle: string;
  data: DailyMetricPoint[];
  color: string;
  variant?: "area" | "bar";
  seriesLabel: string;
  badge?: React.ReactNode;
}

export function AuditTrendCard({
  title,
  subtitle,
  data,
  color,
  variant = "bar",
  seriesLabel,
  badge,
}: AuditTrendCardProps) {
  const gradientId = useId().replace(/:/g, "");
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const peak = data.reduce((max, d) => Math.max(max, d.value), 0);

  const chartConfig: ChartConfig = {
    value: {
      label: seriesLabel,
      color,
    },
  };

  return (
    <Card className="rounded-xl border-slate-200/90 bg-white shadow-2xs">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="text-sm font-semibold text-slate-900">
            {title}
          </CardTitle>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {badge}
          <div className="text-right text-[11px] text-slate-500">
            <span className="font-semibold text-slate-800">{total}</span> total ·{" "}
            <span className="font-semibold text-slate-800">{peak}</span> peak
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-1">
        <ChartContainer config={chartConfig} className="h-52 w-full aspect-auto">
          {variant === "area" ? (
            <AreaChart
              data={data}
              margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <ChartTooltip
                content={<ChartTooltipContent indicator="line" />}
              />
              <Area
                type="monotone"
                dataKey="value"
                name={seriesLabel}
                stroke={color}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 4 }}
              />
            </AreaChart>
          ) : (
            <BarChart
              data={data}
              margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <ChartTooltip
                cursor={{ fill: "#f1f5f9" }}
                content={<ChartTooltipContent />}
              />
              <Bar
                dataKey="value"
                name={seriesLabel}
                fill={color}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
