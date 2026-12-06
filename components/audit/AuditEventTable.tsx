"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Search, Eye, History, ArrowLeft, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { AuditEvent, getAuditEvents } from "@/api+/sap/audit/auditLogService";
import { resolveModuleName } from "@/lib/audit/moduleNames";
import { getMenuInfoByObjectCode } from "@/lib/menu-lookup";

function isRawObjectIdentifier(value: string | undefined | null): boolean {
  return !!value && value.trim().startsWith("@");
}

function resolveReferenceLabel(event: AuditEvent): string | undefined {
  const byObjectCode = event.U_ObjectKey ? getMenuInfoByObjectCode(event.U_ObjectKey)?.title : undefined;
  if (byObjectCode) return byObjectCode;

  const raw = event.U_ObjectType;
  if (!raw || isRawObjectIdentifier(raw) || /^\d+$/.test(raw)) return undefined;

  const byModule = resolveModuleName(raw);
  if (byModule && byModule.toLowerCase() !== raw.toLowerCase()) return byModule;

  return undefined;
}

function humanizeEventType(value: string | undefined | null): string {
  if (!value) return "";
  return value
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

function tryParseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function FactRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-xs font-bold text-slate-800">{value}</span>
    </div>
  );
}

type PermissionItem = { key: string; moduleName: string; componentName?: string };

function normalizePermissionList(raw: string | null): PermissionItem[] {
  const parsed = tryParseJson(raw);
  if (!Array.isArray(parsed)) return [];

  if (parsed.every((item) => item && typeof item === "object" && "ModuleID" in item)) {
    return (parsed as { ModuleID: string; ComponentID?: string }[]).map(({ ModuleID, ComponentID }) => ({
      key: `${ModuleID}|${ComponentID || ""}`,
      moduleName: resolveModuleName(ModuleID),
      componentName: ComponentID ? resolveModuleName(ComponentID) : undefined,
    }));
  }

  if (parsed.every((item) => typeof item === "string")) {
    return (parsed as string[]).map((item) => ({ key: item, moduleName: item }));
  }

  return [];
}

function groupByModule(items: PermissionItem[]): Map<string, Set<string>> {
  const grouped = new Map<string, Set<string>>();
  items.forEach(({ moduleName, componentName }) => {
    if (!grouped.has(moduleName)) grouped.set(moduleName, new Set());
    if (componentName) grouped.get(moduleName)!.add(componentName);
  });
  return grouped;
}

function DiffCardGroup({
  grouped,
  tone,
}: {
  grouped: Map<string, Set<string>>;
  tone: "added" | "removed";
}) {
  const toneClasses =
    tone === "added"
      ? { border: "border-emerald-200", bg: "bg-emerald-50", title: "text-emerald-900", tag: "border-emerald-200 text-emerald-700" }
      : { border: "border-red-200", bg: "bg-red-50", title: "text-red-900", tag: "border-red-200 text-red-700" };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {Array.from(grouped.entries()).map(([moduleName, components]) => (
        <div key={moduleName} className={`rounded-xl border ${toneClasses.border} ${toneClasses.bg} p-3`}>
          <div className={`text-sm font-bold ${toneClasses.title}`}>{moduleName}</div>
          {components.size > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from(components).map((c) => (
                <span key={c} className={`rounded-full bg-white border ${toneClasses.tag} px-2 py-0.5 text-[11px]`}>
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function PermissionDiff({ oldRaw, newRaw }: { oldRaw: string | null; newRaw: string | null }) {
  const oldItems = normalizePermissionList(oldRaw);
  const newItems = normalizePermissionList(newRaw);
  const oldKeys = new Set(oldItems.map((i) => i.key));
  const newKeys = new Set(newItems.map((i) => i.key));

  const added = newItems.filter((i) => !oldKeys.has(i.key));
  const removed = oldItems.filter((i) => !newKeys.has(i.key));
  const unchangedCount = newItems.length - added.length;

  if (added.length === 0 && removed.length === 0) {
    return <p className="text-sm text-slate-400 italic">No changes.</p>;
  }

  const addedGrouped = groupByModule(added);
  const removedGrouped = groupByModule(removed);

  return (
    <div className="space-y-5">
      {addedGrouped.size > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700 mb-2">
            <ArrowUpCircle className="h-4 w-4" />
            Access granted
          </div>
          <DiffCardGroup grouped={addedGrouped} tone="added" />
        </div>
      )}
      {removedGrouped.size > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-red-700 mb-2">
            <ArrowDownCircle className="h-4 w-4" />
            Access removed
          </div>
          <DiffCardGroup grouped={removedGrouped} tone="removed" />
        </div>
      )}
      {unchangedCount > 0 && (
        <p className="text-[11px] text-slate-400">{unchangedCount} other permission{unchangedCount === 1 ? "" : "s"} unchanged.</p>
      )}
    </div>
  );
}

function isPermissionShapedValue(raw: string | null): boolean {
  const parsed = tryParseJson(raw);
  if (!Array.isArray(parsed)) return false;
  if (parsed.length === 0) return true;
  return (
    parsed.every((item) => item && typeof item === "object" && "ModuleID" in item) ||
    parsed.every((item) => typeof item === "string")
  );
}

const DOC_STATUS_LABELS: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
  bost_Paid: "Paid",
  bost_Delivered: "Delivered",
};

function humanizeStatus(value: string): string {
  return DOC_STATUS_LABELS[value] ?? value.replace(/^bost_/, "");
}

const DOC_TYPE_LABELS: Record<string, string> = {
  dDocument_Items: "Items",
  dDocument_Service: "Service",
};

function humanizeDocType(value: string): string {
  return DOC_TYPE_LABELS[value] ?? value.replace(/^dDocument_/, "");
}

function DocumentSummary({ raw }: { raw: string }) {
  const parsed = tryParseJson(raw) as Record<string, unknown> | null;
  if (!parsed) return <p className="text-sm text-slate-400 italic">No details recorded.</p>;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {parsed.DocNum !== undefined && <FactRow label="Document #" value={String(parsed.DocNum)} />}
      {typeof parsed.DocType === "string" && <FactRow label="Document Type" value={humanizeDocType(parsed.DocType)} />}
      {typeof parsed.DocumentStatus === "string" && <FactRow label="Status" value={humanizeStatus(parsed.DocumentStatus)} />}
      {typeof parsed.CardName === "string" && <FactRow label="Business Partner" value={parsed.CardName} />}
      {typeof parsed.Routed === "boolean" && <FactRow label="Routed by rule" value={parsed.Routed ? "Yes" : "No"} />}
    </div>
  );
}

function SnapshotSummary({ raw }: { raw: string }) {
  const parsed = tryParseJson(raw) as { events?: unknown[]; clicks?: unknown[]; capturedAtUtc?: string } | null;
  if (!parsed) return <p className="text-sm text-slate-400 italic">No details recorded.</p>;

  const eventCount = Array.isArray(parsed.events) ? parsed.events.length : 0;
  const clickCount = Array.isArray(parsed.clicks) ? parsed.clicks.length : 0;

  const byCategory = new Map<string, number>();
  (parsed.events as Record<string, string>[] | undefined)?.forEach((e) => {
    const cat = e.U_Category || "Other";
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + 1);
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <FactRow label="Events captured" value={eventCount} />
        <FactRow label="Clicks captured" value={clickCount} />
      </div>
      {byCategory.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {Array.from(byCategory.entries()).map(([cat, count]) => (
            <span key={cat} className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs text-slate-700">
              {cat}: {count}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function DecisionSummary({ raw }: { raw: string }) {
  const parsed = tryParseJson(raw) as { Remarks?: string } | null;
  if (!parsed?.Remarks) return null;
  return <p className="text-sm text-slate-700 italic">"{parsed.Remarks}"</p>;
}

function ValueSection({ label, raw, eventType }: { label: string; raw: string | null; eventType: string }) {
  if (!raw) return null;

  let body: React.ReactNode;
  if (eventType.startsWith("DOCUMENT_CREATE") || eventType.startsWith("DOCUMENT_DRAFT")) {
    body = <DocumentSummary raw={raw} />;
  } else if (eventType === "CRITICAL_INCIDENT_SNAPSHOT") {
    body = <SnapshotSummary raw={raw} />;
  } else if (eventType.startsWith("APPROVAL_DECISION")) {
    body = <DecisionSummary raw={raw} />;
  } else {
    body = <p className="text-sm text-slate-500 italic">No further detail available.</p>;
  }

  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">{label}</div>
      {body}
    </div>
  );
}

function severityBadgeClass(severity: string) {
  switch (severity) {
    case "Critical":
      return "bg-red-100 text-red-700 border border-red-200";
    case "Warning":
      return "bg-amber-100 text-amber-700 border border-amber-200";
    default:
      return "bg-slate-100 text-slate-600 border border-slate-200";
  }
}

function formatTimestamp(value: string) {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

function EventDetailView({ event, onBack }: { event: AuditEvent; onBack: () => void }) {
  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <header className="flex h-14 items-center gap-3 border-b px-6 bg-slate-50/50">
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5 mr-2" />
          Back
        </Button>
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{humanizeEventType(event.U_EventType)}</h2>
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${severityBadgeClass(event.U_Severity)}`}>
          {event.U_Severity}
        </span>
      </header>

      <div className="flex-1 overflow-auto px-6 py-6 space-y-5 max-w-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <FactRow label="When" value={formatTimestamp(event.U_CreatedAt)} />
          <FactRow label="Performed by" value={event.U_ActorUserName || event.U_ActorUserCode || "Unknown"} />
          {event.U_TargetUserCode && <FactRow label="Target user" value={event.U_TargetUserCode} />}
          {resolveReferenceLabel(event) && (
            <FactRow
              label={event.U_Category === "Document" ? "Document" : "Reference"}
              value={resolveReferenceLabel(event)}
            />
          )}
          {event.U_IPAddress && <FactRow label="IP Address" value={event.U_IPAddress} />}
        </div>

        {event.U_SessionId && (
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-xs">
              <span className="font-semibold text-slate-500 uppercase tracking-wide mr-2">Session</span>
              <span className="font-mono text-slate-700">{event.U_SessionId}</span>
            </div>
            <Link
              href={`/dashboard/audit-logs/clickstream?session=${encodeURIComponent(event.U_SessionId)}`}
              className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
            >
              <History className="h-3 w-3" />
              View session activity
            </Link>
          </div>
        )}

        {event.U_ProbableCause && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm">
            <span className="font-bold">Probable cause: </span>
            {event.U_ProbableCause}
          </div>
        )}

        {isPermissionShapedValue(event.U_OldValue) || isPermissionShapedValue(event.U_NewValue) ? (
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">What changed</div>
            <PermissionDiff oldRaw={event.U_OldValue} newRaw={event.U_NewValue} />
          </div>
        ) : (
          <>
            <ValueSection label="Before" raw={event.U_OldValue} eventType={event.U_EventType} />
            <ValueSection label="After" raw={event.U_NewValue} eventType={event.U_EventType} />
          </>
        )}
      </div>
    </div>
  );
}

export function AuditEventTable({
  category,
  title,
  fixedSeverity,
  headerAction,
}: {
  category?: string | string[];
  title: string;
  fixedSeverity?: string;
  headerAction?: React.ReactNode;
}) {
  const categories = category ? (Array.isArray(category) ? category : [category]) : [undefined];
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCode, setUserCode] = useState("");
  const [severity, setSeverity] = useState<string>(fixedSeverity ?? "all");
  const [skip, setSkip] = useState(0);
  const [detail, setDetail] = useState<AuditEvent | null>(null);
  const top = 50;

  const load = async (nextSkip = skip) => {
    setLoading(true);
    try {
      const batches = await Promise.all(
        categories.map((cat) =>
          getAuditEvents({
            category: cat,
            userCode: userCode || undefined,
            severity: severity === "all" ? undefined : severity,
            skip: nextSkip,
            top,
          })
        )
      );
      const merged = batches
        .flat()
        .sort((a, b) => (a.U_CreatedAt < b.U_CreatedAt ? 1 : -1));
      setEvents(merged);
      setSkip(nextSkip);
    } catch (error) {
      toast.error("Failed to load audit log.");
    } finally {
      setLoading(false);
    }
  };

  const categoriesKey = categories.join(",");

  useEffect(() => {
    load(0);
  }, [categoriesKey]);

  const canGoNext = events.length === top;

  if (detail) {
    return <EventDetailView event={detail} onBack={() => setDetail(null)} />;
  }

  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <header className="flex h-14 items-center justify-between border-b px-6 bg-slate-50/50">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{title}</h2>
        <div className="flex items-center gap-2">
          {headerAction}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => load(0)}
            disabled={loading}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <RefreshCw className="h-3.5 w-3.5 mr-2" />}
            Refresh
          </Button>
        </div>
      </header>

      <div className="flex items-center gap-2 border-b px-6 py-3 bg-white">
        <div className="relative w-56">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={userCode}
            onChange={(e) => setUserCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load(0)}
            placeholder="Filter by user code..."
            className="h-8 pl-9 text-xs"
          />
        </div>
        {!fixedSeverity && (
          <Select value={severity} onValueChange={(v) => setSeverity(v)}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="Info">Info</SelectItem>
              <SelectItem value="Warning">Warning</SelectItem>
              <SelectItem value="Critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Button size="sm" className="h-8 text-xs" onClick={() => load(0)} disabled={loading}>
          Apply
        </Button>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
          </div>
        ) : events.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            No entries found.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Performed By</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.Code}>
                  <TableCell className="text-xs whitespace-nowrap">{formatTimestamp(event.U_CreatedAt)}</TableCell>
                  <TableCell className="text-xs font-medium">{humanizeEventType(event.U_EventType)}</TableCell>
                  <TableCell className="text-xs">
                    {event.U_ActorUserName || event.U_ActorUserCode || "Unknown"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {event.U_TargetUserCode ||
                      (isRawObjectIdentifier(event.U_ObjectKey) || /^\d+$/.test(event.U_ObjectKey || "")
                        ? "-"
                        : event.U_ObjectKey) ||
                      "-"}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{event.U_IPAddress || "-"}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${severityBadgeClass(event.U_Severity)}`}>
                      {event.U_Severity}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setDetail(event)}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="flex items-center justify-between border-t px-6 py-3">
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          disabled={skip === 0 || loading}
          onClick={() => load(Math.max(0, skip - top))}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          disabled={!canGoNext || loading}
          onClick={() => load(skip + top)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
