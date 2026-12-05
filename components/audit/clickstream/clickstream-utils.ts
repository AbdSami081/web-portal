import {
  Activity,
  Compass,
  Eye,
  FileCheck2,
  LogIn,
  LogOut,
  MousePointerClick,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { format } from "date-fns";

import { AuditClick } from "@/api+/sap/audit/auditLogService";
import { resolveModuleName } from "@/lib/audit/moduleNames";
import { findMenuItemByPath } from "@/lib/menu-data";
import {
  NormalizedEventType,
  SessionSummary,
  TimelineEvent,
  TimelineEventMetadata,
} from "./types";

export interface EventVisualConfig {
  label: NormalizedEventType;
  icon: LucideIcon;
  dotBg: string;
  dotRing: string;
  dotText: string;
  badgeClass: string;
  accentBorder: string;
  subtleBg: string;
  iconTint: string;
}

export const ALL_EVENT_TYPES: NormalizedEventType[] = [
  "Page View",
  "Login Success",
  "Login Failed",
  "Menu Click",
  "Button Click",
  "Form Submission",
  "Logout",
  "API Activity",
];

export const EVENT_TYPE_CONFIG: Record<NormalizedEventType, EventVisualConfig> = {
  "Page View": {
    label: "Page View",
    icon: Eye,
    dotBg: "bg-sky-600",
    dotRing: "ring-sky-100",
    dotText: "text-white",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80",
    accentBorder: "border-l-sky-500",
    subtleBg: "bg-sky-50/50",
    iconTint: "text-sky-600",
  },
  "Login Success": {
    label: "Login Success",
    icon: LogIn,
    dotBg: "bg-emerald-600",
    dotRing: "ring-emerald-100",
    dotText: "text-white",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    accentBorder: "border-l-emerald-500",
    subtleBg: "bg-emerald-50/40",
    iconTint: "text-emerald-600",
  },
  "Login Failed": {
    label: "Login Failed",
    icon: ShieldAlert,
    dotBg: "bg-rose-600",
    dotRing: "ring-rose-100",
    dotText: "text-white",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
    accentBorder: "border-l-rose-500",
    subtleBg: "bg-rose-50/40",
    iconTint: "text-rose-600",
  },
  "Menu Click": {
    label: "Menu Click",
    icon: Compass,
    dotBg: "bg-indigo-600",
    dotRing: "ring-indigo-100",
    dotText: "text-white",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    accentBorder: "border-l-indigo-500",
    subtleBg: "bg-indigo-50/40",
    iconTint: "text-indigo-600",
  },
  "Button Click": {
    label: "Button Click",
    icon: MousePointerClick,
    dotBg: "bg-blue-600",
    dotRing: "ring-blue-100",
    dotText: "text-white",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200/80",
    accentBorder: "border-l-blue-500",
    subtleBg: "bg-blue-50/40",
    iconTint: "text-blue-600",
  },
  "Form Submission": {
    label: "Form Submission",
    icon: FileCheck2,
    dotBg: "bg-violet-600",
    dotRing: "ring-violet-100",
    dotText: "text-white",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200/80",
    accentBorder: "border-l-violet-500",
    subtleBg: "bg-violet-50/40",
    iconTint: "text-violet-600",
  },
  Logout: {
    label: "Logout",
    icon: LogOut,
    dotBg: "bg-amber-500",
    dotRing: "ring-amber-100",
    dotText: "text-white",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
    accentBorder: "border-l-amber-500",
    subtleBg: "bg-amber-50/40",
    iconTint: "text-amber-600",
  },
  "API Activity": {
    label: "API Activity",
    icon: Activity,
    dotBg: "bg-teal-600",
    dotRing: "ring-teal-100",
    dotText: "text-white",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200/80",
    accentBorder: "border-l-teal-500",
    subtleBg: "bg-teal-50/40",
    iconTint: "text-teal-600",
  },
};

export function tryParseJson(raw: unknown): unknown {
  if (raw == null) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

export function formatEventLabel(value: string | undefined | null): string {
  if (!value) return "Activity";
  return value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export function resolveScreenLabel(screen: string | undefined | null): string {
  if (!screen) return "Workspace";
  if (!screen.startsWith("/")) return screen;
  return findMenuItemByPath(screen)?.title ?? screen;
}

export function parseTimestampMs(value: string | undefined | null): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function formatExactTimestamp(value: string | undefined | null): string {
  const ms = parseTimestampMs(value);
  if (!ms) return value || "—";
  return format(new Date(ms), "MMM d, yyyy · hh:mm:ss a");
}

export function formatShortTime(value: string | undefined | null): string {
  const ms = parseTimestampMs(value);
  if (!ms) return "—";
  return format(new Date(ms), "hh:mm:ss a");
}

export function formatDurationMs(ms: number): string {
  if (ms <= 0) return "< 1s";
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 1) return `${ms}ms`;
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function formatTimeDelta(currentMs: number, previousMs: number | null): string | null {
  if (!previousMs || !currentMs) return null;
  const diff = Math.abs(currentMs - previousMs);
  if (diff < 1000) return `+${diff}ms`;
  return `+${formatDurationMs(diff)}`;
}

export function classifyEventType(
  rawType: string | undefined | null,
  category?: string | null,
  trailType?: "Click" | "Event"
): NormalizedEventType {
  const upper = (rawType || "").toUpperCase();
  const catUpper = (category || "").toUpperCase();

  if (upper === "PAGE_VIEW" || upper.includes("PAGE_VIEW") || upper === "VIEW") {
    return "Page View";
  }
  if (upper === "LOGIN_SUCCESS") {
    return "Login Success";
  }
  if (upper === "LOGIN_FAILED" || upper === "LOGIN_BLOCKED_LOCKED" || upper.includes("LOGIN_FAIL")) {
    return "Login Failed";
  }
  if (upper.startsWith("LOGOUT") || catUpper === "LOGOUT") {
    return "Logout";
  }
  if (upper === "MENU_CLICK" || upper.includes("NAVIGATION")) {
    return "Menu Click";
  }
  if (upper === "BUTTON_CLICK" || upper === "PRINT" || upper.includes("CLICK")) {
    return "Button Click";
  }
  if (
    upper.includes("FORM_SUBMIT") ||
    upper.includes("FORM_SUBMISSION") ||
    upper.startsWith("DOCUMENT_CREATE") ||
    upper.startsWith("APPROVAL_DECISION") ||
    upper.endsWith("_CHANGE")
  ) {
    return "Form Submission";
  }
  if (
    upper.includes("API") ||
    upper.includes("SNAPSHOT") ||
    catUpper === "DOCUMENT" ||
    catUpper === "APPROVAL" ||
    catUpper === "AUTH" ||
    catUpper === "CRITICAL" ||
    trailType === "Event"
  ) {
    return "API Activity";
  }
  return "Button Click";
}

function deriveStatus(
  rawStatus: string | null | undefined,
  severity: string | null | undefined,
  eventType: NormalizedEventType
): { status: string | null; tone: TimelineEvent["statusTone"] } {
  const candidate = rawStatus?.trim() || severity?.trim() || null;

  if (eventType === "Login Failed") {
    return { status: candidate || "Failed", tone: "error" };
  }
  if (eventType === "Login Success") {
    return { status: candidate || "Authenticated", tone: "success" };
  }
  if (!candidate) {
    return { status: null, tone: "neutral" };
  }

  const lower = candidate.toLowerCase();
  if (lower.includes("fail") || lower.includes("error") || lower === "critical" || lower.includes("block") || lower.includes("reject")) {
    return { status: candidate, tone: "error" };
  }
  if (lower === "warning" || lower.includes("warn") || lower.includes("draft")) {
    return { status: candidate, tone: "warning" };
  }
  if (lower === "success" || lower.includes("approv") || lower === "ok") {
    return { status: candidate, tone: "success" };
  }
  if (lower === "info") {
    return { status: candidate, tone: "info" };
  }
  return { status: candidate, tone: "neutral" };
}

function summarizeObjectPayload(parsed: unknown): string | null {
  if (!parsed || typeof parsed !== "object") return null;
  if (Array.isArray(parsed)) {
    return `${parsed.length} item${parsed.length === 1 ? "" : "s"}`;
  }
  const obj = parsed as Record<string, unknown>;
  const parts: string[] = [];

  if (obj.button) parts.push(`Triggered "${String(obj.button)}"`);
  if (obj.DocNum !== undefined) parts.push(`Document #${String(obj.DocNum)}`);
  if (obj.docEntry !== undefined && Number(obj.docEntry) > 0) parts.push(`DocEntry ${String(obj.docEntry)}`);
  if (obj.CardName) parts.push(`Partner: ${String(obj.CardName)}`);
  if (obj.Remarks) parts.push(`"${String(obj.Remarks)}"`);
  if (obj.method || obj.endpoint || obj.url) {
    const method = obj.method ? `${String(obj.method).toUpperCase()} ` : "";
    const target = String(obj.endpoint || obj.url || "");
    if (target) parts.push(`${method}${target}`);
  }
  if (obj.statusCode !== undefined) parts.push(`HTTP ${String(obj.statusCode)}`);
  if (obj.formName || obj.form) parts.push(`Form: ${String(obj.formName || obj.form)}`);

  if (parts.length > 0) return parts.join(" · ");

  const entries = Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && typeof v !== "object")
    .slice(0, 3);
  if (entries.length > 0) {
    return entries.map(([k, v]) => `${formatEventLabel(k)}: ${String(v)}`).join(" · ");
  }
  return null;
}

function extractClientHints(detailObj: unknown): { deviceHint: string | null; browserHint: string | null } {
  if (!detailObj || typeof detailObj !== "object" || Array.isArray(detailObj)) {
    return { deviceHint: null, browserHint: null };
  }
  const obj = detailObj as Record<string, unknown>;
  const device = typeof obj.device === "string" ? obj.device : typeof obj.platform === "string" ? obj.platform : null;
  const browser =
    typeof obj.browser === "string"
      ? obj.browser
      : typeof obj.userAgent === "string"
      ? obj.userAgent
      : null;
  return { deviceHint: device, browserHint: browser };
}

function buildMetadataPairs(
  row: Record<string, unknown>,
  parsedDetail: unknown,
  parsedOld: unknown,
  parsedNew: unknown,
  rawScreen: string,
  resolvedScreen: string
): TimelineEventMetadata[] {
  const pairs: TimelineEventMetadata[] = [];

  const str = (key: string) => {
    const val = row[key];
    return typeof val === "string" && val.trim() ? val.trim() : null;
  };

  if (rawScreen && rawScreen !== resolvedScreen) {
    pairs.push({ label: "Route Path", value: rawScreen, mono: true });
  }
  const code = str("Code");
  if (code) pairs.push({ label: "Record Code", value: code, mono: true });

  const ip = str("U_IPAddress");
  if (ip) pairs.push({ label: "IP Address", value: ip, mono: true });

  const targetUser = str("U_TargetUserCode");
  if (targetUser) pairs.push({ label: "Target User", value: targetUser });

  const objType = str("U_ObjectType");
  if (objType) pairs.push({ label: "Object Type", value: objType });

  const objKey = str("U_ObjectKey");
  if (objKey) pairs.push({ label: "Object Key", value: objKey, mono: true });

  if (parsedDetail && typeof parsedDetail === "object" && !Array.isArray(parsedDetail)) {
    Object.entries(parsedDetail as Record<string, unknown>).forEach(([k, v]) => {
      if (v === null || v === undefined || v === "") return;
      pairs.push({
        label: formatEventLabel(k),
        value: typeof v === "object" ? JSON.stringify(v) : String(v),
        mono: k.toLowerCase().includes("id") || k.toLowerCase().includes("url") || k.toLowerCase().includes("entry"),
      });
    });
  } else if (typeof parsedDetail === "string" && parsedDetail.trim()) {
    pairs.push({ label: "Detail", value: parsedDetail.trim() });
  }

  const formatChangeSummary = (val: unknown): string | null => {
    if (Array.isArray(val)) {
      if (val.every((i) => i && typeof i === "object" && "ModuleID" in (i as Record<string, unknown>))) {
        return `${val.length} module permission${val.length === 1 ? "" : "s"}`;
      }
      return `${val.length} entries`;
    }
    if (val && typeof val === "object") {
      return summarizeObjectPayload(val);
    }
    if (typeof val === "string" && val.trim()) return val.trim();
    return null;
  };

  const oldSummary = formatChangeSummary(parsedOld);
  if (oldSummary) pairs.push({ label: "Previous State", value: oldSummary });

  const newSummary = formatChangeSummary(parsedNew);
  if (newSummary) pairs.push({ label: "New State", value: newSummary });

  return pairs;
}

export function normalizeTrailRow(
  rawRow: Record<string, unknown>,
  sequenceNumber: number
): TimelineEvent {
  const trailType: "Click" | "Event" = rawRow.TrailType === "Event" ? "Event" : "Click";
  const isClick = trailType === "Click";

  const str = (key: string) => {
    const val = rawRow[key];
    return typeof val === "string" ? val : val != null ? String(val) : "";
  };

  const rawType = isClick ? str("U_ActionType") : str("U_EventType");
  const category = isClick ? "Clickstream" : str("U_Category");
  const eventType = classifyEventType(rawType, category, trailType);

  const rawScreen = isClick ? str("U_Screen") : str("U_ObjectType") || str("U_Category");
  const screen = isClick ? resolveScreenLabel(rawScreen) : rawScreen ? resolveModuleName(rawScreen) || formatEventLabel(rawScreen) : "System";

  const timestamp = str("U_CreatedAt");
  const timestampMs = parseTimestampMs(timestamp);

  const parsedDetail = tryParseJson(rawRow.U_Detail) ?? (typeof rawRow.U_Detail === "string" && rawRow.U_Detail.trim() ? rawRow.U_Detail : null);
  const parsedOld = tryParseJson(rawRow.U_OldValue);
  const parsedNew = tryParseJson(rawRow.U_NewValue);

  const probableCause = str("U_ProbableCause") || null;
  const objectKey = str("U_ObjectKey") || null;
  const objectType = str("U_ObjectType") || null;
  const targetUserCode = str("U_TargetUserCode") || null;

  const { status, tone } = deriveStatus(
    isClick ? str("U_Outcome") : null,
    isClick ? null : str("U_Severity"),
    eventType
  );

  let description = "";
  if (isClick) {
    description =
      summarizeObjectPayload(parsedDetail) ||
      (typeof parsedDetail === "string" ? parsedDetail : "") ||
      (rawScreen && rawScreen !== screen ? `Route: ${rawScreen}` : `User performed ${formatEventLabel(rawType).toLowerCase()} on ${screen}`);
  } else {
    description =
      probableCause ||
      summarizeObjectPayload(parsedNew) ||
      summarizeObjectPayload(parsedOld) ||
      (targetUserCode ? `Target user: ${targetUserCode}` : "") ||
      (objectKey && !objectKey.startsWith("@") ? `Reference: ${objectKey}` : "") ||
      `${formatEventLabel(category)} audit event recorded`;
  }

  const { deviceHint, browserHint } = extractClientHints(parsedDetail);

  const actorCode = isClick ? str("U_UserCode") : str("U_ActorUserCode");
  const actorName = (isClick ? str("U_UserName") : str("U_ActorUserName")) || actorCode || "Unknown User";

  return {
    id: str("Code") || `${trailType}-${sequenceNumber}-${timestampMs}`,
    sequenceNumber,
    trailType,
    rawType,
    eventType,
    displayLabel: formatEventLabel(rawType) || eventType,
    categoryLabel: category || eventType,
    screen,
    rawScreen,
    timestamp,
    timestampMs,
    description,
    status,
    statusTone: tone,
    actorCode: actorCode || "—",
    actorName,
    targetUserCode,
    ipAddress: str("U_IPAddress") || null,
    sessionId: str("U_SessionId"),
    objectType,
    objectKey,
    probableCause,
    metadataPairs: buildMetadataPairs(rawRow, parsedDetail, parsedOld, parsedNew, rawScreen, screen),
    rawDetail: (parsedDetail as Record<string, unknown> | string | null) ?? null,
    oldValue: parsedOld ?? rawRow.U_OldValue ?? null,
    newValue: parsedNew ?? rawRow.U_NewValue ?? null,
    deviceHint,
    browserHint,
  };
}

export function normalizeClickRow(click: AuditClick, index: number): TimelineEvent {
  return normalizeTrailRow(
    {
      ...click,
      TrailType: "Click",
    },
    index + 1
  );
}

export function groupClicksIntoSessions(clicks: AuditClick[]): SessionSummary[] {
  const bySession = new Map<string, AuditClick[]>();

  clicks.forEach((click) => {
    const sid = click.U_SessionId || "unknown-session";
    const list = bySession.get(sid);
    if (list) list.push(click);
    else bySession.set(sid, [click]);
  });

  const summaries: SessionSummary[] = [];

  bySession.forEach((items, sessionId) => {
    const sorted = [...items].sort(
      (a, b) => parseTimestampMs(a.U_CreatedAt) - parseTimestampMs(b.U_CreatedAt)
    );
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const firstMs = parseTimestampMs(first.U_CreatedAt);
    const lastMs = parseTimestampMs(last.U_CreatedAt);

    const screenSet = new Set<string>();
    const actionSet = new Set<NormalizedEventType>();
    let hasError = false;
    let hasWarning = false;
    let hasLogout = false;
    let deviceHint: string | null = null;

    sorted.forEach((c) => {
      const resolved = resolveScreenLabel(c.U_Screen);
      if (resolved) screenSet.add(resolved);
      const classified = classifyEventType(c.U_ActionType, null, "Click");
      actionSet.add(classified);
      if (classified === "Logout") hasLogout = true;
      if (classified === "Login Failed") hasError = true;
      const outcomeLower = (c.U_Outcome || "").toLowerCase();
      if (outcomeLower.includes("error") || outcomeLower.includes("fail")) {
        hasWarning = true;
      }
      if (!deviceHint && c.U_Detail) {
        const parsed = tryParseJson(c.U_Detail);
        const hints = extractClientHints(parsed);
        if (hints.browserHint || hints.deviceHint) {
          deviceHint = [hints.deviceHint, hints.browserHint].filter(Boolean).join(" · ");
        }
      }
    });

    const status: SessionSummary["status"] = hasError
      ? "Alert"
      : hasWarning
      ? "Warning"
      : hasLogout
      ? "Completed"
      : "Active";

    summaries.push({
      sessionId,
      userCode: last.U_UserCode || first.U_UserCode || "Unknown",
      userName: last.U_UserName || first.U_UserName || last.U_UserCode || "Unknown User",
      ipAddress: last.U_IPAddress || first.U_IPAddress || null,
      eventCount: sorted.length,
      firstTimestamp: first.U_CreatedAt,
      lastTimestamp: last.U_CreatedAt,
      firstTimestampMs: firstMs,
      lastTimestampMs: lastMs,
      durationLabel: formatDurationMs(Math.max(0, lastMs - firstMs)),
      screens: Array.from(screenSet),
      actionTypes: Array.from(actionSet),
      status,
      lastScreen: resolveScreenLabel(last.U_Screen),
      lastActionLabel: formatEventLabel(last.U_ActionType),
      deviceSummary: deviceHint || (last.U_IPAddress ? `Web Client (${last.U_IPAddress})` : "Web Portal Client"),
    });
  });

  return summaries.sort((a, b) => b.lastTimestampMs - a.lastTimestampMs);
}

export interface SessionHeaderMeta {
  sessionId: string;
  userName: string;
  userCode: string;
  ipAddress: string | null;
  startedAt: string | null;
  endedAt: string | null;
  durationLabel: string;
  totalEvents: number;
  deviceInfo: string;
  browserInfo: string;
  status: "Active" | "Completed" | "Warning" | "Alert";
  statusReason: string;
}

export function deriveSessionHeaderMeta(
  events: TimelineEvent[],
  sessionId: string
): SessionHeaderMeta {
  if (events.length === 0) {
    return {
      sessionId,
      userName: "Session User",
      userCode: "—",
      ipAddress: null,
      startedAt: null,
      endedAt: null,
      durationLabel: "0s",
      totalEvents: 0,
      deviceInfo: "Web Portal Client",
      browserInfo: "Not recorded by backend",
      status: "Active",
      statusReason: "No events recorded",
    };
  }

  const chronological = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
  const first = chronological[0];
  const last = chronological[chronological.length - 1];

  const actor = chronological.find((e) => e.actorName && e.actorName !== "Unknown User") || first;
  const ip = chronological.find((e) => e.ipAddress)?.ipAddress || null;
  const deviceEvent = chronological.find((e) => e.deviceHint);
  const browserEvent = chronological.find((e) => e.browserHint);

  const hasCritical = chronological.some(
    (e) => e.statusTone === "error" || e.eventType === "Login Failed"
  );
  const hasWarning = chronological.some((e) => e.statusTone === "warning");
  const hasLogout = chronological.some((e) => e.eventType === "Logout");

  let status: SessionHeaderMeta["status"] = "Active";
  let statusReason = "Session active / open trail";
  if (hasCritical) {
    status = "Alert";
    statusReason = "Failure or critical event detected";
  } else if (hasLogout) {
    status = "Completed";
    statusReason = "Session ended via logout";
  } else if (hasWarning) {
    status = "Warning";
    statusReason = "Validation or warning events present";
  }

  return {
    sessionId,
    userName: actor.actorName,
    userCode: actor.actorCode,
    ipAddress: ip,
    startedAt: first.timestamp,
    endedAt: last.timestamp,
    durationLabel: formatDurationMs(Math.max(0, last.timestampMs - first.timestampMs)),
    totalEvents: chronological.length,
    deviceInfo: deviceEvent?.deviceHint || "Desktop / Web Portal",
    browserInfo: browserEvent?.browserHint || (ip ? `IP ${ip}` : "Browser UA not logged"),
    status,
    statusReason,
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
