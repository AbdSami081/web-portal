"use client";

import { AuditEventTable } from "@/components/audit/AuditEventTable";

export default function DocumentTrailPage() {
  return <AuditEventTable category="Document" title="Document Create/Update Audit Trail" />;
}
