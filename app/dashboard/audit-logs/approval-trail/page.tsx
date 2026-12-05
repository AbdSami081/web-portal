"use client";

import { AuditEventTable } from "@/components/audit/AuditEventTable";

export default function ApprovalTrailPage() {
  return <AuditEventTable category="Approval" title="Approval Workflow Audit Trail" />;
}
