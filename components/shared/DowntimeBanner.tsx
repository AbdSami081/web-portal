"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getDowntimeSettings, DowntimeSettings } from "@/api+/sap/config/downtimeService";

const POLL_INTERVAL_MS = 5000;

function formatScheduledAt(value?: string | null): string {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return value;
  }
}

export function DowntimeBanner() {
  const [settings, setSettings] = useState<DowntimeSettings | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      const result = await getDowntimeSettings();
      if (!cancelled) setSettings(result);
    };

    void poll();
    timerRef.current = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!settings?.Enabled) return null;

  const message =
    settings.Message ||
    (settings.ScheduledAt
      ? `Portal will be down at ${formatScheduledAt(settings.ScheduledAt)}`
      : "Portal downtime is scheduled.");

  return (
    <div className="fixed top-3 right-3 z-[9999] animate-pulse">
      <div className="flex items-center gap-2 rounded-lg bg-red-600 text-white px-3.5 py-2 shadow-lg border border-red-700 max-w-xs">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="text-xs font-bold leading-snug">{message}</span>
      </div>
    </div>
  );
}

export default DowntimeBanner;
