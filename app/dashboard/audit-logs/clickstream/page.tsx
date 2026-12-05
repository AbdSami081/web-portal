"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import {
  AuditClick,
  getAuditClicks,
  getAuditSessionTrail,
} from "@/api+/sap/audit/auditLogService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deriveSessionHeaderMeta,
  formatEventLabel,
  formatExactTimestamp,
  normalizeTrailRow,
  resolveScreenLabel,
} from "@/components/audit/clickstream/clickstream-utils";
import { SessionHeader } from "@/components/audit/clickstream/SessionHeader";
import { SessionTimeline } from "@/components/audit/clickstream/SessionTimeline";
import { TimelineFilters } from "@/components/audit/clickstream/TimelineFilters";
import {
  NormalizedEventType,
  TimelineEvent,
} from "@/components/audit/clickstream/types";

function ClickstreamPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlSession = searchParams.get("session");

  const [clicks, setClicks] = useState<AuditClick[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCode, setUserCode] = useState("");

  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const selectedSessionRef = useRef<string | null>(null);
  const [trailRows, setTrailRows] = useState<Record<string, unknown>[]>([]);
  const [trailLoading, setTrailLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<NormalizedEventType | "all">("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const loadClicks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAuditClicks({
        userCode: userCode.trim() || undefined,
        top: 100,
      });
      setClicks(data);
    } catch {
      toast.error("Failed to load clickstream log.");
    } finally {
      setLoading(false);
    }
  }, [userCode]);

  useEffect(() => {
    void loadClicks();
  }, []);

  const fetchSessionTrail = useCallback(async (sessionId: string) => {
    setTrailLoading(true);
    try {
      const data = await getAuditSessionTrail(sessionId);
      setTrailRows(data);
    } catch {
      toast.error("Failed to load session replay.");
    } finally {
      setTrailLoading(false);
    }
  }, []);

  const openSession = useCallback(
    (sessionId: string, syncUrl = true) => {
      selectedSessionRef.current = sessionId;
      setSelectedSession(sessionId);
      setSelectedEventId(null);
      setExpandedIds(new Set());
      setSearchQuery("");
      setSelectedType("all");
      setSortOrder("asc");

      if (syncUrl && pathname) {
        router.replace(`${pathname}?session=${encodeURIComponent(sessionId)}`, {
          scroll: false,
        });
      }
      void fetchSessionTrail(sessionId);
    },
    [fetchSessionTrail, pathname, router]
  );

  const handleBack = useCallback(() => {
    selectedSessionRef.current = null;
    setSelectedSession(null);
    setTrailRows([]);
    setSelectedEventId(null);
    setExpandedIds(new Set());
    if (pathname) {
      router.replace(pathname, { scroll: false });
    }
  }, [pathname, router]);

  useEffect(() => {
    if (urlSession && urlSession !== selectedSessionRef.current) {
      openSession(urlSession, false);
    } else if (!urlSession && selectedSessionRef.current) {
      selectedSessionRef.current = null;
      setSelectedSession(null);
      setTrailRows([]);
    }
  }, [urlSession, openSession]);

  const normalizedEvents = useMemo<TimelineEvent[]>(() => {
    const sortedRaw = [...trailRows].sort((a, b) =>
      String(a.U_CreatedAt ?? "").localeCompare(String(b.U_CreatedAt ?? ""))
    );
    return sortedRaw.map((row, idx) => normalizeTrailRow(row, idx + 1));
  }, [trailRows]);

  const sessionMeta = useMemo(
    () => deriveSessionHeaderMeta(normalizedEvents, selectedSession ?? ""),
    [normalizedEvents, selectedSession]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = normalizedEvents.filter((evt) => {
      if (selectedType !== "all" && evt.eventType !== selectedType) {
        return false;
      }
      if (q) {
        const text = [
          evt.displayLabel,
          evt.eventType,
          evt.screen,
          evt.description,
          evt.status ?? "",
          evt.actorName,
          evt.actorCode,
        ]
          .join(" ")
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    return sortOrder === "desc" ? [...matching].reverse() : matching;
  }, [normalizedEvents, searchQuery, selectedType, sortOrder]);

  const handleSelectEvent = useCallback(
    (event: TimelineEvent) => {
      const alreadySelected = selectedEventId === event.id;
      setSelectedEventId(event.id);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (!alreadySelected) {
          next.add(event.id);
        } else if (next.has(event.id)) {
          next.delete(event.id);
        } else {
          next.add(event.id);
        }
        return next;
      });
    },
    [selectedEventId]
  );

  const allExpanded =
    filteredEvents.length > 0 &&
    filteredEvents.every((e) => expandedIds.has(e.id));

  const handleToggleExpandAll = useCallback(() => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(filteredEvents.map((e) => e.id)));
    }
  }, [allExpanded, filteredEvents]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedType("all");
  }, []);

  if (selectedSession) {
    return (
      <div className="flex flex-col h-full bg-slate-50/70 font-sans overflow-hidden">
        <SessionHeader
          meta={sessionMeta}
          onBack={handleBack}
          onRefresh={() => void fetchSessionTrail(selectedSession)}
          loading={trailLoading}
        />

        <div
          id="clickstream-scroll-container"
          className="flex-1 overflow-auto px-4 py-5 sm:px-6"
        >
          <div className="mx-auto max-w-3xl space-y-5">
            <TimelineFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedType={selectedType}
              onTypeChange={setSelectedType}
              sortOrder={sortOrder}
              onToggleSort={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              allExpanded={allExpanded}
              onToggleExpandAll={handleToggleExpandAll}
              totalCount={normalizedEvents.length}
              filteredCount={filteredEvents.length}
            />

            {trailLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              </div>
            ) : (
              <SessionTimeline
                events={filteredEvents}
                selectedEventId={selectedEventId}
                expandedIds={expandedIds}
                onSelectEvent={handleSelectEvent}
                onResetFilters={handleResetFilters}
                hasActiveFilters={Boolean(searchQuery.trim()) || selectedType !== "all"}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <header className="flex h-14 items-center justify-between border-b px-6 bg-slate-50/50">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          User Activity / Clickstream Log
        </h2>
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => void loadClicks()}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 mr-2" />
          )}
          Refresh
        </Button>
      </header>

      <div className="flex items-center gap-2 border-b px-6 py-3 bg-white">
        <div className="relative w-56">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={userCode}
            onChange={(e) => setUserCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void loadClicks()}
            placeholder="Filter by user code..."
            className="h-8 pl-9 text-xs"
          />
        </div>
        <Button
          size="sm"
          className="h-8 text-xs"
          onClick={() => void loadClicks()}
          disabled={loading}
        >
          Apply
        </Button>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
          </div>
        ) : clicks.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            No activity recorded yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Screen</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Session</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clicks.map((click) => (
                <TableRow
                  key={click.Code}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() => openSession(click.U_SessionId, true)}
                >
                  <TableCell className="text-xs whitespace-nowrap">
                    {formatExactTimestamp(click.U_CreatedAt)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {click.U_UserName || click.U_UserCode}
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    {formatEventLabel(click.U_ActionType)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {resolveScreenLabel(click.U_Screen)}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {click.U_Outcome || "-"}
                  </TableCell>
                  <TableCell className="text-xs font-mono text-blue-600 hover:underline">
                    {click.U_SessionId.slice(0, 8)}...
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

export default function ClickstreamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-slate-400" />
        </div>
      }
    >
      <ClickstreamPageContent />
    </Suspense>
  );
}
