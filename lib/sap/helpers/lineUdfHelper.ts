/**
 * Extract the user-defined field (UDF) properties from a raw SAP document line.
 * Service Layer returns line UDFs as `U_*` keys directly on each DocumentLine;
 * the store line-mappers only cherry-pick known columns, so without this the
 * line UDF values are silently dropped when an existing document is loaded.
 */
// U_WP_ApprEngine / U_WP_ApprStatus are mirrored onto the form purely to drive
// the read-only approval-engine badge (see setValue calls in *DocumentHeader.tsx) -
// they are never real persisted UDFs on ProductionOrders/StockTransfers (OWOR/OWTR).
// Confirmed live: "Property 'U_WP_ApprEngine' of 'ProductionOrder'/'StockTransfer'
// is invalid" when they got swept up and resent on Remarks update / ITR create.
// Excluding them here (instead of per call site) covers every document type at once.
const UI_ONLY_APPROVAL_KEYS = new Set(["U_WP_ApprEngine", "U_WP_ApprStatus"]);

export function pickLineUdfs(line: Record<string, any> | null | undefined): Record<string, any> {
  const out: Record<string, any> = {};
  if (!line) return out;
  for (const key of Object.keys(line)) {
    if (key.length > 2 && key[0] === "U" && key[1] === "_") {
      if (UI_ONLY_APPROVAL_KEYS.has(key)) continue; // see note above
      out[key] = line[key];
    }
  }
  return out;
}
