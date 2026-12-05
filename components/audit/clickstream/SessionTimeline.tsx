"use client";

import { useEffect, useState } from "react";
import { ArrowUp, History } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatTimeDelta } from "./clickstream-utils";
import { TimelineEventCard } from "./TimelineEventCard";
import { TimelineEvent } from "./types";

interface SessionTimelineProps {
  events: TimelineEvent[];
  selectedEventId: string | null;
  expandedIds: Set<string>;
  onSelectEvent: (event: TimelineEvent) => void;
  onResetFilters?: () => void;
  hasActiveFilters: boolean;
}

const INITIAL_VISIBLE_COUNT = 100;
const VISIBLE_STEP = 100;

export function SessionTimeline({
  events,
  selectedEventId,
  expandedIds,
  onSelectEvent,
  onResetFilters,
  hasActiveFilters,
}: SessionTimelineProps) {
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_COUNT);

  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_COUNT);
  }, [events.length]);

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center shadow-2xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-3">
          <History className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-800">
          {hasActiveFilters
            ? "No matching events in this session"
            : "No activity recorded for this session"}
        </h3>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          {hasActiveFilters
            ? "Try adjusting your search keywords, event type selection, or time window."
            : "This session does not contain any recorded clickstream or audit trail events yet."}
        </p>
        {hasActiveFilters && onResetFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="mt-4 h-8 rounded-xl text-xs"
          >
            Reset all filters
          </Button>
        )}
      </div>
    );
  }

  const visibleEvents = events.slice(0, visibleLimit);
  const remainingCount = events.length - visibleEvents.length;

  return (
    <div className="space-y-4">
      <ol className="relative">
        {visibleEvents.map((event, idx) => {
          const prevEvent = idx > 0 ? visibleEvents[idx - 1] : null;
          const timeDelta = prevEvent
            ? formatTimeDelta(event.timestampMs, prevEvent.timestampMs)
            : null;

          return (
            <TimelineEventCard
              key={event.id}
              event={event}
              isFirst={idx === 0}
              isLast={idx === visibleEvents.length - 1 && remainingCount === 0}
              isSelected={selectedEventId === event.id}
              isExpanded={expandedIds.has(event.id)}
              timeDelta={timeDelta}
              onSelect={onSelectEvent}
            />
          );
        })}
      </ol>

      {remainingCount > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-2xs">
          <span className="text-xs text-slate-500">
            Showing {visibleEvents.length} of {events.length} events
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisibleLimit((prev) => prev + VISIBLE_STEP)}
            className="h-8 rounded-xl text-xs"
          >
            Load next {Math.min(VISIBLE_STEP, remainingCount)}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setVisibleLimit(events.length)}
            className="h-8 rounded-xl bg-blue-600 text-xs text-white hover:bg-blue-700"
          >
            Show all ({events.length})
          </Button>
        </div>
      )}

      {visibleEvents.length > 15 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => {
              const scroller = document.getElementById("clickstream-scroll-container");
              scroller?.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs hover:border-blue-300 hover:text-blue-600 transition-colors"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            Back to top
          </button>
        </div>
      )}
    </div>
  );
}
