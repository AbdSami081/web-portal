import { getAccessToken } from "@/api+/sap/auth/authService";
import { sendClickstreamBatch, ClickstreamEvent } from "@/api+/sap/audit/auditLogService";
import { AUDIT_LOGGING_ENABLED } from "@/lib/config/auditConfig";

let cachedSessionId: string | null = null;
let cachedForToken: string | null = null;

function decodeToken(token: string): Record<string, unknown> | null {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function getClickstreamSessionId(): string | null {
  const token = getAccessToken();
  if (!token) return null;
  if (token === cachedForToken && cachedSessionId) return cachedSessionId;
  const decoded = decodeToken(token);
  const sessionId =
    (decoded?.SessionId as string | undefined) ||
    (decoded?.sessionId as string | undefined) ||
    null;
  cachedForToken = token;
  cachedSessionId = sessionId;
  return sessionId;
}

let queue: ClickstreamEvent[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let flushing = false;

async function flush() {
  if (flushing || queue.length === 0) return;
  const sessionId = getClickstreamSessionId();
  if (!sessionId) return;

  flushing = true;
  const batch = queue;
  queue = [];
  try {
    await sendClickstreamBatch(sessionId, batch);
  } catch {
    return;
  } finally {
    flushing = false;
  }
}

function scheduleFlush() {
  if (flushTimer || typeof window === "undefined") return;
  flushTimer = setInterval(() => {
    void flush();
  }, 5000);
}

export function trackActivity(
  actionType: string,
  screen?: string,
  detail?: unknown,
  outcome?: string
) {
  if (!AUDIT_LOGGING_ENABLED) return;
  if (typeof window === "undefined") return;
  if (!getAccessToken()) return;

  queue.push({
    actionType,
    screen,
    detail,
    outcome,
    occurredAtUtc: new Date().toISOString(),
  });

  scheduleFlush();

  if (queue.length >= 20) {
    void flush();
  }
}

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      void flush();
    }
  });
}
