import { DocumentType } from "@/types/master/DocumentType";
import { filterMenusByAllowedModules, MenuItem, SERVER_MENUS } from "@/lib/menu-data";

export interface ReferenceableDocument {
  code: number;
  sapCode: string;
  label: string;
  url: string;
  resource: string;
  hasBusinessPartner: boolean;
}

/**
 * Documents whose SAP Accounting tab exposes Referenced Document.
 * Left out until their SAP help page is confirmed for the supported patch:
 * Sales Return Request (234000031), A/R Down Payment Request, Purchase Request
 * (1470000113), A/P Reserve Invoice (shares object 18 with A/P Invoice),
 * A/P Down Payment Request, Goods Return Request (234000032), Goods Receipt (59).
 */
const CONFIRMED_URLS = new Set([
  "/dashboard/sales/quotation/new",
  "/dashboard/sales/order",
  "/dashboard/sales/delivery",
  "/dashboard/sales/return",
  "/dashboard/sales/invoice",
  "/dashboard/sales/ar_creditmemo",
  "/dashboard/sales/dp_invoice",
  "/dashboard/purchase/quotation/new",
  "/dashboard/purchase/order/new",
  "/dashboard/purchase/grpo/new",
  "/dashboard/purchase/goodsreturn",
  "/dashboard/purchase/invoice/new",
  "/dashboard/purchase/apcreditmemo",
  "/dashboard/purchase/apdownpaymentinvoice",
  "/dashboard/inventory/transfer-request",
  "/dashboard/inventory/transfer",
  "/dashboard/inventory/Good_Issue",
  "/dashboard/production/production-order",
]);

const RESOURCE_BY_URL: Record<string, { resource: string; sapCode: string; hasBusinessPartner: boolean }> = {
  "/dashboard/sales/quotation/new": { resource: "Quotations", sapCode: "23", hasBusinessPartner: true },
  "/dashboard/sales/order": { resource: "Orders", sapCode: "17", hasBusinessPartner: true },
  "/dashboard/sales/delivery": { resource: "DeliveryNotes", sapCode: "15", hasBusinessPartner: true },
  "/dashboard/sales/return": { resource: "Returns", sapCode: "16", hasBusinessPartner: true },
  "/dashboard/sales/invoice": { resource: "Invoices", sapCode: "13", hasBusinessPartner: true },
  "/dashboard/sales/ar_creditmemo": { resource: "CreditNotes", sapCode: "14", hasBusinessPartner: true },
  "/dashboard/sales/dp_invoice": { resource: "DownPayments", sapCode: "203", hasBusinessPartner: true },
  "/dashboard/purchase/quotation/new": { resource: "PurchaseQuotations", sapCode: "540000006", hasBusinessPartner: true },
  "/dashboard/purchase/order/new": { resource: "PurchaseOrders", sapCode: "22", hasBusinessPartner: true },
  "/dashboard/purchase/grpo/new": { resource: "PurchaseDeliveryNotes", sapCode: "20", hasBusinessPartner: true },
  "/dashboard/purchase/goodsreturn": { resource: "PurchaseReturns", sapCode: "21", hasBusinessPartner: true },
  "/dashboard/purchase/invoice/new": { resource: "PurchaseInvoices", sapCode: "18", hasBusinessPartner: true },
  "/dashboard/purchase/apcreditmemo": { resource: "PurchaseCreditNotes", sapCode: "19", hasBusinessPartner: true },
  "/dashboard/purchase/apdownpaymentinvoice": { resource: "PurchaseDownPayments", sapCode: "204", hasBusinessPartner: true },
  "/dashboard/inventory/transfer-request": { resource: "InventoryTransferRequests", sapCode: "1250000001", hasBusinessPartner: true },
  "/dashboard/inventory/transfer": { resource: "StockTransfers", sapCode: "67", hasBusinessPartner: true },
  "/dashboard/inventory/Good_Issue": { resource: "InventoryGenExits", sapCode: "60", hasBusinessPartner: false },
  "/dashboard/production/production-order": { resource: "ProductionOrders", sapCode: "202", hasBusinessPartner: false },
};

function leaves(items: MenuItem[] | undefined, found: MenuItem[]) {
  for (const item of items ?? []) {
    if (item.url && item.url !== "#") found.push(item);
    if (item.items?.length) leaves(item.items, found);
  }
}

export function referenceOptionsForUser(allowedModules: string[] | undefined | null): ReferenceableDocument[] {
  const allowed = filterMenusByAllowedModules(SERVER_MENUS, allowedModules);
  const items: MenuItem[] = [];
  leaves(allowed, items);
  return items.flatMap((item) => {
    const meta = RESOURCE_BY_URL[item.url];
    if (!meta || !CONFIRMED_URLS.has(item.url) || item.objectCode == null) return [];
    return [{
      code: Number(item.objectCode),
      sapCode: meta.sapCode,
      label: item.title,
      url: item.url,
      resource: meta.resource,
      hasBusinessPartner: meta.hasBusinessPartner,
    }];
  });
}

export const REFERENCEABLE_DOCUMENTS: ReferenceableDocument[] = referenceOptionsForUser(["all"]);

export function isReferencedDocumentPage(pathname: string): boolean {
  return CONFIRMED_URLS.has(pathname.split("?")[0]);
}

export function sapObjectType(code: number | string): string {
  const match = REFERENCEABLE_DOCUMENTS.find((doc) => doc.code === Number(code) || doc.sapCode === String(code));
  if (match) return match.sapCode;
  if (Number(code) === DocumentType.PurchaseQuotation) return "540000006";
  return String(code);
}

export function getReferencableDocumentByCode(code: number | string): ReferenceableDocument | undefined {
  return REFERENCEABLE_DOCUMENTS.find((doc) => doc.code === Number(code) || doc.sapCode === String(code));
}

export function getReferencableDocumentLabel(code: number | string): string {
  return getReferencableDocumentByCode(code)?.label ?? String(code);
}
