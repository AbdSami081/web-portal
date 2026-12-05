const STORAGE_KEY = "wp_pending_logout";

interface PendingLogout {
  accessToken: string;
  automatic: boolean;
  queuedAt: number;
}

function isTokenExpired(token: string): boolean {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

export function queuePendingLogout(accessToken: string, automatic: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken, automatic, queuedAt: Date.now() } satisfies PendingLogout)
    );
  } catch {
    // best-effort only
  }
}

function clearPendingLogout() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // best-effort only
  }
}

function getPendingLogout(): PendingLogout | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingLogout) : null;
  } catch {
    return null;
  }
}

export async function flushPendingLogout(): Promise<void> {
  const pending = getPendingLogout();
  if (!pending) return;

  if (isTokenExpired(pending.accessToken)) {
    clearPendingLogout();
    return;
  }

  try {
    const { default: apiClient } = await import("@/lib/apiClient");
    await apiClient.post("api/Auth/logout", null, {
      params: { automatic: pending.automatic },
      headers: { Authorization: `Bearer ${pending.accessToken}` },
    });
    clearPendingLogout();
  } catch {
    // still unreachable - leave it queued, the next flush attempt will retry
  }
}
