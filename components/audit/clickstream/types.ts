export type NormalizedEventType =
  | "Page View"
  | "Login Success"
  | "Login Failed"
  | "Menu Click"
  | "Button Click"
  | "Form Submission"
  | "Logout"
  | "API Activity";

export interface TimelineEventMetadata {
  label: string;
  value: string;
  mono?: boolean;
}

export interface TimelineEvent {
  id: string;
  sequenceNumber: number;
  trailType: "Click" | "Event";
  rawType: string;
  eventType: NormalizedEventType;
  displayLabel: string;
  categoryLabel: string;
  screen: string;
  rawScreen: string;
  timestamp: string;
  timestampMs: number;
  description: string;
  status: string | null;
  statusTone: "success" | "error" | "warning" | "info" | "neutral";
  actorCode: string;
  actorName: string;
  targetUserCode: string | null;
  ipAddress: string | null;
  sessionId: string;
  objectType: string | null;
  objectKey: string | null;
  probableCause: string | null;
  metadataPairs: TimelineEventMetadata[];
  rawDetail: Record<string, unknown> | string | null;
  oldValue: unknown;
  newValue: unknown;
  deviceHint: string | null;
  browserHint: string | null;
}

export interface SessionSummary {
  sessionId: string;
  userCode: string;
  userName: string;
  ipAddress: string | null;
  eventCount: number;
  firstTimestamp: string;
  lastTimestamp: string;
  firstTimestampMs: number;
  lastTimestampMs: number;
  durationLabel: string;
  screens: string[];
  actionTypes: NormalizedEventType[];
  status: "Active" | "Completed" | "Warning" | "Alert";
  lastScreen: string;
  lastActionLabel: string;
  deviceSummary: string;
}
