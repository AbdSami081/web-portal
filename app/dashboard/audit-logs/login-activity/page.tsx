"use client";

import { AuditEventTable } from "@/components/audit/AuditEventTable";

export default function LoginActivityPage() {
  return <AuditEventTable category={["Login", "Logout"]} title="Login / Logout Activity" />;
}
