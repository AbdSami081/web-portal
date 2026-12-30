import { SERVER_MENUS, collectLeafItems } from "@/lib/menu-data";

export type DocTypeOption = { objType: string; label: string };

const EXCLUDED_MODULE_TITLES = new Set(["Administration", "Reporting"]);

// Exactly the documents SAP lists under Approval Templates > Documents, with SAP's
// own wording. Anything not keyed here (master data, reports, Production Order,
// Journal Entry/Voucher) cannot go through SAP's approval process.
const SAP_APPROVABLE_DOCUMENTS: Record<string, string> = {
  // Sales - A/R
  "23": "Sales Quotation",
  "17": "Sales Order",
  "15": "Delivery",
  "234000031": "Returns Request",
  "16": "Returns",
  "203": "A/R Down Payment",
  "13": "A/R Invoice",
  "14": "A/R Credit Memo",
  // Purchasing - A/P
  "540000006": "Purchase Quotation",
  "22": "Purchase Order",
  "20": "Goods Receipt PO",
  "234000032": "Goods Returns Request",
  "21": "Goods Returns",
  "204": "A/P Down Payment",
  "18": "A/P Invoice",
  "19": "A/P Credit Memo",
  // Internal Requisition
  "1470000113": "Purchase Request",
  // Inventory
  "59": "Goods Receipt",
  "60": "Goods Issue",
  "1250000001": "Inventory Transfer Request",
  "67": "Inventory Transfer",
};

export function computeConfiguredModuleIds(
  portalConfig: { modules?: string; Code?: string; code?: string }[]
): Set<string> {
  const ids = new Set<string>();
  portalConfig.forEach((cfg) => {
    const mid = cfg.modules;
    if (!mid) return;
    mid.split(",").forEach((m) => {
      const trimmed = m.trim().toLowerCase();
      if (trimmed) ids.add(trimmed);
    });
  });
  return ids;
}

export function getDocTypeOptions(allowedModuleIds?: Set<string>): DocTypeOption[] {
  const menus = SERVER_MENUS.filter((menu) => !EXCLUDED_MODULE_TITLES.has(menu.title));
  const hasConfig = !!allowedModuleIds && allowedModuleIds.size > 0;

  // @WEB_PORTAL_CONFIG stores one row per menu entry - the document leaves as well as
  // the parent modules - so a document counts as configured when either its own menu
  // id or its module's id is listed. Matching only the module id hid every document
  // whose parent module was never added as its own row.
  const byObjType = new Map<string, { option: DocTypeOption; menuTitles: Set<string> }>();

  for (const menu of menus) {
    const moduleEnabled = hasConfig && allowedModuleIds!.has(menu.id.toLowerCase());

    for (const item of collectLeafItems([menu])) {
      if (item.objectCode === undefined || item.objectCode === null) continue;

      const rawType = String(item.objectCode);
      const objType = rawType === "54" ? "540000006" : rawType;
      const sapLabel = SAP_APPROVABLE_DOCUMENTS[objType];
      if (!sapLabel) continue;

      if (hasConfig && !moduleEnabled && !allowedModuleIds!.has(item.id.toLowerCase())) continue;

      const existing = byObjType.get(objType);
      if (existing) {
        existing.menuTitles.add(item.title);
        // Several menu entries can share one SAP object (A/P Invoice and A/P Reserve
        // Invoice are both 18). Fall back to SAP's own name instead of joining titles.
        existing.option.label = sapLabel;
        continue;
      }

      byObjType.set(objType, {
        option: { objType, label: item.title },
        menuTitles: new Set([item.title]),
      });
    }
  }

  return Array.from(byObjType.values())
    .map((entry) => entry.option)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}
