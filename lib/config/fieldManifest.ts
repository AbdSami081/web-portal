import type { FieldCatalogEntry } from "@/types/fieldCatalog.type";
import { DocumentType } from "@/types/master/DocumentType";
import {
  PURCHASE_HEADER_FIELDS,
  PURCHASE_FOOTER_FIELDS,
  PURCHASE_INVOICE_FOOTER_FIELDS,
  PURCHASE_DOWNPAYMENT_INVOICE_FOOTER_FIELDS,
  PURCHASE_LINE_FIELDS,
  PURCHASE_SERVICE_LINE_FIELDS,
  SALES_HEADER_FIELDS,
  SALES_FOOTER_FIELDS,
  SALES_INVOICE_FOOTER_FIELDS,
  SALES_DOWNPAYMENT_INVOICE_FOOTER_FIELDS,
  SALES_LINE_FIELDS,
  SALES_SERVICE_LINE_FIELDS,
  INVENTORY_GOOD_ISSUE_HEADER_FIELDS,
  INVENTORY_TRANSFER_HEADER_FIELDS,
  INVENTORY_GOOD_ISSUE_LINE_FIELDS,
  INVENTORY_TRANSFER_LINE_FIELDS,
  INVENTORY_TRANSFER_REQUEST_LINE_FIELDS,
  INVENTORY_FOOTER_FIELDS,
  PRODUCTION_HEADER_FIELDS,
  PRODUCTION_LINE_FIELDS,
  PRODUCTION_FOOTER_FIELDS,
  resolveFields,
  INVENTORY_GOOD_RECEIPT_HEADER_FIELDS,
  INVENTORY_GOOD_RECEIPT_LINE_FIELDS,
  OPEN_ITEMS_REPORT_FIELDS,
  FINANCIAL_JOURNAL_HEADER_FIELDS,
  FINANCIAL_JOURNAL_LINE_FIELDS,
} from "./documentFieldsConfig";
import { BOM_HEADER_FIELDS, BOM_LINE_FIELDS } from "@/lib/config/bomFieldCatalog";

export interface DocFieldCatalog {
  header: FieldCatalogEntry[];
  line: FieldCatalogEntry[];
}

function dedupe(entries: FieldCatalogEntry[]): FieldCatalogEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => (seen.has(e.key) ? false : (seen.add(e.key), true)));
}

const PURCHASE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...PURCHASE_HEADER_FIELDS, ...PURCHASE_FOOTER_FIELDS])),
  line: dedupe(resolveFields([...PURCHASE_LINE_FIELDS, ...PURCHASE_SERVICE_LINE_FIELDS])),
};

// A/P Invoice and A/P Down Payment Invoice get their own catalog for the same
// reason as the Sales side - see SALES_INVOICE_CATALOG above.
const PURCHASE_INVOICE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...PURCHASE_HEADER_FIELDS, ...PURCHASE_INVOICE_FOOTER_FIELDS])),
  line: PURCHASE_CATALOG.line,
};

const PURCHASE_DOWNPAYMENT_INVOICE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...PURCHASE_HEADER_FIELDS, ...PURCHASE_DOWNPAYMENT_INVOICE_FOOTER_FIELDS])),
  line: PURCHASE_CATALOG.line,
};

const SALES_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...SALES_HEADER_FIELDS, ...SALES_FOOTER_FIELDS])),
  line: dedupe(resolveFields([...SALES_LINE_FIELDS, ...SALES_SERVICE_LINE_FIELDS])),
};

const SALES_INVOICE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...SALES_HEADER_FIELDS, ...SALES_INVOICE_FOOTER_FIELDS])),
  line: SALES_CATALOG.line,
};

const SALES_DOWNPAYMENT_INVOICE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...SALES_HEADER_FIELDS, ...SALES_DOWNPAYMENT_INVOICE_FOOTER_FIELDS])),
  line: SALES_CATALOG.line,
};

const PRODUCTION_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...PRODUCTION_HEADER_FIELDS, ...PRODUCTION_FOOTER_FIELDS])),
  line: resolveFields(PRODUCTION_LINE_FIELDS),
};

const BOM_CATALOG: DocFieldCatalog = {
  header: BOM_HEADER_FIELDS,
  line: BOM_LINE_FIELDS,
};

const INVENTORY_GOOD_ISSUE_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...INVENTORY_GOOD_ISSUE_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS])),
  line: resolveFields(INVENTORY_GOOD_ISSUE_LINE_FIELDS),
};

const INVENTORY_TRANSFER_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...INVENTORY_TRANSFER_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS])),
  line: resolveFields(INVENTORY_TRANSFER_LINE_FIELDS),
};

const INVENTORY_TRANSFER_REQUEST_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...INVENTORY_TRANSFER_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS])),
  line: resolveFields(INVENTORY_TRANSFER_REQUEST_LINE_FIELDS),
};

const INVENTORY_GOOD_RECEIPT_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields([...INVENTORY_GOOD_RECEIPT_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS])),
  line: resolveFields(INVENTORY_GOOD_RECEIPT_LINE_FIELDS),
};

const OPEN_ITEMS_REPORT_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields(OPEN_ITEMS_REPORT_FIELDS)),
  line: [],
};

const FINANCIAL_JOURNAL_CATALOG: DocFieldCatalog = {
  header: dedupe(resolveFields(FINANCIAL_JOURNAL_HEADER_FIELDS)),
  line: resolveFields(FINANCIAL_JOURNAL_LINE_FIELDS),
};

export function getFieldCatalog(
  url: string,
  objectCode: number | string | undefined
): DocFieldCatalog | null {
  if (objectCode === undefined || objectCode === null || objectCode === "") return null;
  const code = Number(objectCode);
  if (Number.isNaN(code)) return null;

  if (url === "/dashboard/reports/open-items") return OPEN_ITEMS_REPORT_CATALOG;
  if (url.startsWith("/dashboard/purchase")) {
    if (url === "/dashboard/purchase/invoice/new") return PURCHASE_INVOICE_CATALOG;
    if (url === "/dashboard/purchase/apdownpaymentinvoice") return PURCHASE_DOWNPAYMENT_INVOICE_CATALOG;
    return PURCHASE_CATALOG;
  }
  if (url.startsWith("/dashboard/sales")) {
    if (url === "/dashboard/sales/invoice" || url === "/dashboard/sales/reserve-invoice/new") return SALES_INVOICE_CATALOG;
    if (url === "/dashboard/sales/dp_invoice") return SALES_DOWNPAYMENT_INVOICE_CATALOG;
    return SALES_CATALOG;
  }
  // BOM check must stay above the generic production check
  if (url === "/dashboard/production/bill-of-materials") return BOM_CATALOG;
  if (url.startsWith("/dashboard/production")) return PRODUCTION_CATALOG;
  if (url.startsWith("/dashboard/Financials")) return FINANCIAL_JOURNAL_CATALOG;
  if (url.startsWith("/dashboard/inventory")) {
    if (code === DocumentType.GoodIssue) return INVENTORY_GOOD_ISSUE_CATALOG;
    if (code === DocumentType.InvTransferReq) return INVENTORY_TRANSFER_REQUEST_CATALOG;
    if (code === DocumentType.InvTransfer) return INVENTORY_TRANSFER_CATALOG;
    if (code === DocumentType.GoodsReceipt) return INVENTORY_GOOD_RECEIPT_CATALOG;
    return null;
  }
  return null;
}