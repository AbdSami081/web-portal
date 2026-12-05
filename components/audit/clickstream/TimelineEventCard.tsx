"use client";

import { ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  EVENT_TYPE_CONFIG,
  formatExactTimestamp,
  formatShortTime,
} from "./clickstream-utils";
import { TimelineEvent } from "./types";

interface TimelineEventCardProps {
  event: TimelineEvent;
  isFirst: boolean;
  isLast: boolean;
  isSelected: boolean;
  isExpanded: boolean;
  timeDelta: string | null;
  onSelect: (event: TimelineEvent) => void;
}

const STATUS_BADGE_STYLES: Record<TimelineEvent["statusTone"], string> = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  error: "bg-rose-50 text-rose-700 border-rose-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutral: "bg-slate-100 text-slate-600 border-slate-200",
};

export function TimelineEventCard({
  event,
  isFirst,
  isLast,
  isSelected,
  isExpanded,
  timeDelta,
  onSelect,
}: TimelineEventCardProps) {
  const config = EVENT_TYPE_CONFIG[event.eventType];
  const Icon = config.icon;

  return (
    <li className="group/row relative flex items-stretch gap-3.5 sm:gap-4">
      {/* Vertical connecting line + numbered dot */}
      <div className="flex w-8 sm:w-9 shrink-0 flex-col items-center select-none">
        <div
          className={cn(
            "w-[2px] h-4 transition-colors",
            isFirst ? "bg-transparent" : isSelected ? "bg-blue-300" : "bg-slate-200"
          )}
        />

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => onSelect(event)}
              aria-label={`Event ${event.sequenceNumber}: ${event.displayLabel}`}
              className={cn(
                "z-10 flex h-8 min-w-8 px-1.5 items-center justify-center rounded-full text-xs font-bold tabular-nums ring-4 transition-all cursor-pointer",
                config.dotBg,
                config.dotText,
                isSelected ? "ring-blue-200 scale-110 shadow-sm" : config.dotRing
              )}
            >
              {event.sequenceNumber}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={6} className="text-xs">
            <div className="font-semibold">
              #{event.sequenceNumber} · {event.displayLabel}
            </div>
            <div className="opacity-80">{event.screen}</div>
            <div className="font-mono text-[10px] opacity-75">
              {formatExactTimestamp(event.timestamp)}
            </div>
          </TooltipContent>
        </Tooltip>

        <div
          className={cn(
            "w-[2px] flex-1 transition-colors",
            isLast ? "bg-transparent" : isSelected ? "bg-blue-300" : "bg-slate-200"
          )}
        />
      </div>

      {/* Simple, Clean Event Card */}
      <div className="flex-1 min-w-0 pb-3.5">
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelect(event)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(event);
            }
          }}
          className={cn(
            "rounded-xl border bg-white px-4 py-3.5 transition-all duration-150 cursor-pointer outline-none",
            isSelected
              ? "border-blue-400 bg-blue-50/20 ring-2 ring-blue-500/15 shadow-sm"
              : "border-slate-200/90 shadow-2xs hover:border-slate-300 hover:shadow-sm"
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={cn(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                  config.badgeClass
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {event.displayLabel}
                  </span>
                  {event.status && event.status !== "Info" && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full px-2 py-0 text-[10px] font-medium border",
                        STATUS_BADGE_STYLES[event.statusTone]
                      )}
                    >
                      {event.status}
                    </Badge>
                  )}
                </div>

                <p className="mt-0.5 text-xs font-medium text-slate-600">
                  {event.screen}
                </p>

                {event.description && (
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    {event.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <div className="font-mono text-xs text-slate-600">
                  {formatShortTime(event.timestamp)}
                </div>
                {timeDelta && (
                  <div className="font-mono text-[10px] text-slate-400">
                    {timeDelta}
                  </div>
                )}
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-slate-400 transition-transform duration-150",
                  isExpanded && "rotate-180 text-blue-600"
                )}
              />
            </div>
          </div>

          {/* Clean Expandable Details */}
          {isExpanded && (
            <div
              className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <span className="text-slate-400">Timestamp: </span>
                <span className="font-mono text-slate-700">
                  {formatExactTimestamp(event.timestamp)}
                </span>
              </div>
              <div>
                <span className="text-slate-400">User: </span>
                <span className="text-slate-700">
                  {event.actorName} ({event.actorCode})
                </span>
              </div>
              {event.metadataPairs.map((pair, idx) => (
                <div key={`${pair.label}-${idx}`} className="truncate">
                  <span className="text-slate-400">{pair.label}: </span>
                  <span
                    className={cn(
                      "text-slate-700",
                      pair.mono && "font-mono"
                    )}
                    title={pair.value}
                  >
                    {pair.value}
                  </span>
                </div>
              ))}
              {event.probableCause && (
                <div className="sm:col-span-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-amber-800">
                  <span className="font-semibold">Probable cause: </span>
                  {event.probableCause}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
