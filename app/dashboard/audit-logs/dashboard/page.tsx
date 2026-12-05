"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import {
  AuditDashboardSummary,
  getAuditDashboardSummary,
} from "@/api+/sap/audit/auditLogService";
import { ActiveUsersCard } from "@/components/audit/ActiveUsersCard";
import {
  AuditTrendCard,
  DailyMetricPoint,
} from "@/components/audit/AuditTrendCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { findMenuItemByPath } from "@/lib/menu-data";
import { cn } from "@/lib/utils";

function formatActionLabel(value: string | undefined) {
  if (!value) return "Activity";
  return value
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

function resolveScreenLabel(screen: string | undefined) {
  if (!screen) return "Workspace";
  if (!screen.startsWith("/")) return screen;
  return findMenuItemByPath(screen)?.title ?? screen;
}

function fillDailySeries(
  rows: { Day: string; Count: number }[],
  days: number
): DailyMetricPoint[] {
  const byDay = new Map(rows.map((r) => [r.Day, r.Count]));
  const series: DailyMetricPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - i);
    const key = date.toISOString().slice(0, 10);
    series.push({
      label: date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      value: byDay.get(key) ?? 0,
    });
  }
  return series;
}

function sumSeries(data: DailyMetricPoint[]) {
  return data.reduce((sum, item) => sum + item.value, 0);
}

function peakSeries(data: DailyMetricPoint[]) {
  return data.reduce((max, item) => Math.max(max, item.value), 0);
}

export default function AuditDashboardPage() {
  const [rangeDays, setRangeDays] = useState<7 | 30>(30);
  const [summary, setSummary] = useState<AuditDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (days: 7 | 30) => {
    setLoading(true);
    try {
      const to = new Date();
      const from = new Date();
      from.setUTCDate(from.getUTCDate() - days);
      const data = await getAuditDashboardSummary(
        from.toISOString(),
        to.toISOString()
      );
      setSummary(data);
    } catch {
      toast.error("Failed to load the audit dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(rangeDays);
  }, [load, rangeDays]);

  const loginsData = useMemo(
    () => fillDailySeries(summary?.loginsPerDay ?? [], rangeDays),
    [summary?.loginsPerDay, rangeDays]
  );
  const authChangesData = useMemo(
    () => fillDailySeries(summary?.authChangesPerDay ?? [], rangeDays),
    [summary?.authChangesPerDay, rangeDays]
  );
  const anomaliesData = useMemo(
    () => fillDailySeries(summary?.anomaliesPerDay ?? [], rangeDays),
    [summary?.anomaliesPerDay, rangeDays]
  );

  const totalLogins = sumSeries(loginsData);
  const peakLogins = peakSeries(loginsData);
  const totalAuthChanges = sumSeries(authChangesData);
  const totalAnomalies = sumSeries(anomaliesData);

  const topActions = (summary?.topActions ?? []).slice(0, 8);
  const maxTopAction = Math.max(1, ...topActions.map((a) => a.Count));

  const kpiCards = [
    {
      label: `Logins (${rangeDays}d)`,
      value: totalLogins,
      sub: `Peak ${peakLogins} in a day`,
      icon: LogIn,
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      label: `Auth Changes (${rangeDays}d)`,
      value: totalAuthChanges,
      sub: "Role & permission updates",
      icon: ShieldCheck,
      iconBg: "bg-indigo-50 text-indigo-600",
    },
    {
      label: `Critical Alerts (${rangeDays}d)`,
      value: totalAnomalies,
      sub: totalAnomalies === 0 ? "No critical incidents" : "Requires review",
      icon: totalAnomalies === 0 ? CheckCircle2 : AlertTriangle,
      iconBg:
        totalAnomalies === 0
          ? "bg-emerald-50 text-emerald-600"
          : "bg-rose-50 text-rose-600",
    },
  ];

  return (
    <div className="flex flex-col h-full bg-slate-50/70 font-sans overflow-hidden">
      {/* Clean Header */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto max-w-7xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900">
              Audit Reporting Dashboard
            </h1>
            <p className="text-xs text-slate-500">
              Overview of user logins, permission updates, and portal activity
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    rangeDays === days
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  Last {days}d
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs bg-white"
              onClick={() => void load(rangeDays)}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              )}
              Refresh
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <ActiveUsersCard className="h-full w-full sm:min-w-0 rounded-xl border-slate-200/90 bg-white from-white to-white" />

            {kpiCards.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs"
                >
                  <div
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
                      item.iconBg
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500">
                      {item.label}
                    </div>
                    {loading ? (
                      <Skeleton className="mt-1.5 h-7 w-14 bg-slate-100" />
                    ) : (
                      <div className="text-2xl font-bold tabular-nums text-slate-900 leading-tight">
                        {item.value}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.sub}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Charts Grid */}
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-72 rounded-xl border border-slate-200/90 bg-white p-5 space-y-4"
                >
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-40 bg-slate-100" />
                    <Skeleton className="h-4 w-20 bg-slate-100" />
                  </div>
                  <Skeleton className="h-52 w-full rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <AuditTrendCard
                title="Logins Over Time"
                subtitle={`Successful sign-ins over the last ${rangeDays} days`}
                data={loginsData}
                color="#2563eb"
                variant="area"
                seriesLabel="Logins"
              />

              <AuditTrendCard
                title="Authorization Changes"
                subtitle="User rights and role modifications per day"
                data={authChangesData}
                color="#4f46e5"
                variant="bar"
                seriesLabel="Auth Changes"
              />

              <AuditTrendCard
                title="Critical Anomalies"
                subtitle="High-severity security & system events"
                data={anomaliesData}
                color="#dc2626"
                variant="bar"
                seriesLabel="Anomalies"
                badge={
                  totalAnomalies === 0 ? (
                    <Badge
                      variant="outline"
                      className="rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0"
                    >
                      All clear
                    </Badge>
                  ) : null
                }
              />

              {/* Top Actions & Screens */}
              <Card className="rounded-xl border-slate-200/90 bg-white shadow-2xs">
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="text-sm font-semibold text-slate-900">
                      Most-Used Actions & Screens
                    </CardTitle>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Top clickstream interactions recorded in the portal
                    </p>
                  </div>
                  <MousePointerClick className="h-4 w-4 text-slate-400" />
                </CardHeader>

                <CardContent className="pt-1">
                  {topActions.length === 0 ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      No clickstream data recorded in this period.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {topActions.map((action, i) => {
                        const pct = Math.max(
                          6,
                          Math.round((action.Count / maxTopAction) * 100)
                        );
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-4 shrink-0 font-mono text-[11px] text-slate-400">
                                  {i + 1}.
                                </span>
                                <span className="font-medium text-slate-800 truncate">
                                  {formatActionLabel(action.ActionType)}
                                </span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-500 truncate">
                                  {resolveScreenLabel(action.Screen)}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-semibold text-slate-700">
                                {action.Count}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-600/85 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
