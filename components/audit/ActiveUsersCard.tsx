"use client";

import { useEffect, useState } from "react";
import { UserCheck, Clock } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { getActiveUsers, ActiveUser } from "@/api+/sap/audit/auditLogService";
import { useNotifications } from "@/context/NotificationContext";

function formatLoginTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ActiveUsersCard({ className }: { className?: string }) {
  const { hubConnection } = useNotifications();
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchActiveUsers = async () => {
      try {
        const data = await getActiveUsers();
        if (isMounted) setActiveUsers(data);
      } catch (error) {
        console.error("Failed to fetch active users:", error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchActiveUsers();
    // 60s poll stays as a safety net; the SignalR listener below is what makes this feel instant.
    const interval = window.setInterval(fetchActiveUsers, 60000);

    return () => {
      isMounted = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!hubConnection) return;

    const onActiveUsersChanged = () => {
      getActiveUsers()
        .then(setActiveUsers)
        .catch((error) => console.error("Failed to refresh active users:", error));
    };

    hubConnection.on("ActiveUsersChanged", onActiveUsersChanged);
    return () => {
      hubConnection.off("ActiveUsersChanged", onActiveUsersChanged);
    };
  }, [hubConnection]);

  return (
    <>
      <button
        type="button"
        onClick={() => activeUsers.length > 0 && setModalOpen(true)}
        disabled={activeUsers.length === 0}
        className={`group relative flex items-center gap-4 overflow-hidden rounded-xl border border-zinc-200 bg-gradient-to-br from-white to-zinc-50 p-4 text-left shadow-xs transition-all duration-200 w-full sm:w-auto sm:min-w-[260px] ${activeUsers.length > 0 ? "cursor-pointer hover:border-emerald-300 hover:shadow-sm" : "cursor-default"} ${className ?? ""}`}
      >
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100">
          <UserCheck className="h-5 w-5 text-emerald-600" />
          {activeUsers.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted-foreground">Active Users</div>
          {isLoading ? (
            <Skeleton className="h-7 w-10 bg-zinc-200 mt-1" />
          ) : (
            <div className="text-2xl font-bold text-zinc-900 leading-none">{activeUsers.length}</div>
          )}
        </div>
        {activeUsers.length > 0 && (
          <span className="ml-auto shrink-0 text-xs font-medium text-emerald-600">
            View list →
          </span>
        )}
      </button>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100">
                <UserCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <DialogTitle>Active Users</DialogTitle>
                <DialogDescription className="mt-0.5">
                  {activeUsers.length} currently logged in
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <ScrollArea className="max-h-[360px] -mx-1 px-1">
            <div className="space-y-2">
              {activeUsers.map((activeUser) => (
                <div
                  key={activeUser.UserCode}
                  className="flex items-center gap-3 rounded-lg border border-zinc-100 bg-zinc-50/60 p-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700">
                    {getInitials(activeUser.UserName || activeUser.UserCode)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-zinc-900">
                      {activeUser.UserName || activeUser.UserCode}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatLoginTime(activeUser.LoginAtUtc)}
                    </div>
                  </div>
                  <span className="flex h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                </div>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
