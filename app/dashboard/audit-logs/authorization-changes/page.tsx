"use client";

import { AuditEventTable } from "@/components/audit/AuditEventTable";

export default function AuthorizationChangesPage() {
  return <AuditEventTable category="Auth" title="Authorization & Rights Change Log" />;
}
