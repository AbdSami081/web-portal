import apiClient from "@/lib/apiClient";

export interface AuditEvent {
  Code: string;
  Name: string;
  U_EventType: string;
  U_Category: string;
  U_ActorUserCode: string;
  U_ActorUserName: string;
  U_TargetUserCode: string;
  U_SessionId: string;
  U_IPAddress: string;
  U_ObjectType: string;
  U_ObjectKey: string;
  U_OldValue: string | null;
  U_NewValue: string | null;
  U_Severity: string;
  U_ProbableCause: string | null;
  U_CreatedAt: string;
}

export interface AuditClick {
  Code: string;
  Name: string;
  U_SessionId: string;
  U_UserCode: string;
  U_UserName: string;
  U_ActionType: string;
  U_Screen: string;
  U_Detail: string | null;
  U_Outcome: string | null;
  U_IPAddress: string;
  U_CreatedAt: string;
}

export interface AuditEventQueryParams {
  category?: string;
  userCode?: string;
  targetUserCode?: string;
  objectKey?: string;
  sessionId?: string;
  severity?: string;
  fromUtc?: string;
  toUtc?: string;
  skip?: number;
  top?: number;
}

export interface AuditClickQueryParams {
  sessionId?: string;
  userCode?: string;
  fromUtc?: string;
  toUtc?: string;
  skip?: number;
  top?: number;
}

export const getAuditEvents = async (params: AuditEventQueryParams): Promise<AuditEvent[]> => {
  const response = await apiClient.get<{ success: boolean; data: AuditEvent[] }>(
    "api/AuditLog/events",
    { params }
  );
  return response.data.data ?? [];
};

export const getAuditClicks = async (params: AuditClickQueryParams): Promise<AuditClick[]> => {
  const response = await apiClient.get<{ success: boolean; data: AuditClick[] }>(
    "api/AuditLog/clicks",
    { params }
  );
  return response.data.data ?? [];
};

export const getAuditSessionTrail = async (sessionId: string): Promise<Record<string, unknown>[]> => {
  const response = await apiClient.get<{ success: boolean; data: Record<string, unknown>[] }>(
    `api/AuditLog/session-trail/${encodeURIComponent(sessionId)}`
  );
  return response.data.data ?? [];
};

export interface AuditDashboardSummary {
  loginsPerDay: { Day: string; Count: number }[];
  authChangesPerDay: { Day: string; Count: number }[];
  anomaliesPerDay: { Day: string; Count: number }[];
  topActions: { ActionType: string; Screen: string; Count: number }[];
}

export const getAuditDashboardSummary = async (fromUtc?: string, toUtc?: string): Promise<AuditDashboardSummary> => {
  const response = await apiClient.get<{ success: boolean; data: AuditDashboardSummary }>(
    "api/AuditLog/dashboard-summary",
    { params: { fromUtc, toUtc } }
  );
  return response.data.data;
};

export interface CriticalIncidentSnapshotResult {
  SnapshotId: string;
  CapturedAtUtc: string;
  EventCount: number;
  ClickCount: number;
  CategoryCounts: Record<string, number>;
}

export const captureCriticalIncidentSnapshot = async (reason?: string): Promise<CriticalIncidentSnapshotResult> => {
  const response = await apiClient.post<{ success: boolean; data: CriticalIncidentSnapshotResult }>(
    "api/AuditLog/critical-incident-snapshot",
    { reason }
  );
  return response.data.data;
};

export interface ActiveUser {
  UserCode: string;
  UserName: string;
  LoginAtUtc: string;
}

export const getActiveUsers = async (): Promise<ActiveUser[]> => {
  const response = await apiClient.get<{ success: boolean; data: ActiveUser[] }>("api/AuditLog/active-users");
  return response.data.data ?? [];
};

export interface ClickstreamEvent {
  actionType: string;
  screen?: string;
  detail?: unknown;
  outcome?: string;
  occurredAtUtc?: string;
}

export const sendClickstreamBatch = async (sessionId: string, events: ClickstreamEvent[]): Promise<void> => {
  await apiClient.post("api/AuditLog/clickstream/batch", { sessionId, events });
};
