"use client";

import { ArrowLeft, Clock, Loader2, RefreshCw, User } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatExactTimestamp, SessionHeaderMeta } from "./clickstream-utils";

interface SessionHeaderProps {
  meta: SessionHeaderMeta;
  onBack: () => void;
  onRefresh: () => void;
  loading: boolean;
}

const STATUS_STYLES: Record<SessionHeaderMeta["status"], string> = {
  Active: "bg-blue-50 text-blue-700 border-blue-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Warning: "bg-amber-50 text-amber-800 border-amber-200",
  Alert: "bg-rose-50 text-rose-700 border-rose-200",
};

export function SessionHeader({
  meta,
  onBack,
  onRefresh,
  loading,
}: SessionHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
      <div className="mx-auto max-w-3xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="h-8 px-2.5 text-xs text-slate-600 hover:text-slate-900 shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            Back
          </Button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900">
                Session Replay
              </h1>
              <Badge
                variant="outline"
                className={cn(
                  "rounded-full px-2 py-0 text-[11px] font-medium border",
                  STATUS_STYLES[meta.status]
                )}
              >
                {meta.status}
              </Badge>
              <span className="font-mono text-xs text-slate-400 truncate max-w-[180px] sm:max-w-[240px]">
                {meta.sessionId}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {meta.userName}
                {meta.userCode !== "—" && (
                  <span className="font-mono text-slate-400">({meta.userCode})</span>
                )}
              </span>
              {meta.startedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {formatExactTimestamp(meta.startedAt)} · {meta.durationLabel}
                </span>
              )}
              <span>
                {meta.totalEvents} {meta.totalEvents === 1 ? "event" : "events"}
              </span>
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="h-8 self-start sm:self-auto text-xs"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          )}
          Refresh
        </Button>
      </div>
    </header>
  );
}
