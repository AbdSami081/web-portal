"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AuditEventTable } from "@/components/audit/AuditEventTable";
import {
  captureCriticalIncidentSnapshot,
  CriticalIncidentSnapshotResult,
} from "@/api+/sap/audit/auditLogService";

const CATEGORY_COLORS: Record<string, string> = {
  Login: "bg-blue-500",
  Logout: "bg-blue-400",
  Auth: "bg-amber-500",
  Document: "bg-emerald-500",
  Approval: "bg-purple-500",
  Critical: "bg-red-500",
};

export default function CriticalIncidentsPage() {
  const [capturing, setCapturing] = useState(false);
  const [result, setResult] = useState<CriticalIncidentSnapshotResult | null>(null);

  const handleCapture = async () => {
    setCapturing(true);
    try {
      const data = await captureCriticalIncidentSnapshot("Manual snapshot requested from Critical Incident Log");
      setResult(data);
    } catch {
      return;
    } finally {
      setCapturing(false);
    }
  };

  const maxCategoryCount = result
    ? Math.max(1, ...Object.values(result.CategoryCounts))
    : 1;

  return (
    <>
      <AuditEventTable
        title="Critical Incident Log"
        fixedSeverity="Critical"
        headerAction={
          <Button size="sm" className="h-8 text-xs" onClick={handleCapture} disabled={capturing}>
            {capturing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
            ) : (
              <Camera className="h-3.5 w-3.5 mr-2" />
            )}
            Capture Snapshot
          </Button>
        }
      />

      <Dialog open={!!result} onOpenChange={(open) => !open && setResult(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <DialogTitle>Snapshot Captured</DialogTitle>
            </div>
          </DialogHeader>
          {result && (
            <div className="space-y-4 pt-1">
              <p className="text-xs text-slate-500">
                A consolidated snapshot of the last 60 minutes of system activity has been saved to the log.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <div className="text-2xl font-bold text-slate-800">{result.EventCount}</div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Events</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <div className="text-2xl font-bold text-slate-800">{result.ClickCount}</div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Clicks</div>
                </div>
              </div>
              {Object.keys(result.CategoryCounts).length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">By category</div>
                  {Object.entries(result.CategoryCounts).map(([cat, count]) => (
                    <div key={cat} className="flex items-center gap-2">
                      <div className="w-16 shrink-0 text-xs text-slate-600">{cat}</div>
                      <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-2.5 rounded-full ${CATEGORY_COLORS[cat] ?? "bg-slate-400"}`}
                          style={{ width: `${(count / maxCategoryCount) * 100}%` }}
                        />
                      </div>
                      <div className="w-6 text-right text-xs font-bold text-slate-700">{count}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
