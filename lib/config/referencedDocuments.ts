import { DocumentType } from "@/types/master/DocumentType";

export const REFERENCEABLE_DOCUMENTS = [
  { code: DocumentType.Quotation, label: "Sales Quotation", refType: "Quote", documentKey: "23" },
  { code: DocumentType.Order, label: "Sales Order", refType: "Order", documentKey: "17" },
  { code: DocumentType.Delivery, label: "Delivery", refType: "Delivery", documentKey: "15" },
  { code: DocumentType.SalesReturn, label: "Sales Return", refType: "ReturnReq", documentKey: "16" },
  { code: DocumentType.ARInvoice, label: "A/R Invoice", refType: "Invoice", documentKey: "13" },
  { code: DocumentType.CreditMemo, label: "A/R Credit Memo", refType: "CreditMemo", documentKey: "14" },
  { code: DocumentType.ARDownPaymentInvoice, label: "A/R Down Payment Invoice", refType: "DownPayment", documentKey: "203" },
  { code: DocumentType.PurchaseQuotation, label: "Purchase Quotation", refType: "PurchaseQuote", documentKey: "54" },
  { code: DocumentType.PurchaseOrder, label: "Purchase Order", refType: "PurchaseOrder", documentKey: "22" },
  { code: DocumentType.GoodsReceiptPO, label: "Goods Receipt PO", refType: "GoodsReceipt", documentKey: "20" },
  { code: DocumentType.GoodsReturn, label: "Goods Return", refType: "GoodsReturn", documentKey: "21" },
  { code: DocumentType.APInvoice, label: "A/P Invoice", refType: "PurchaseInvoice", documentKey: "18" },
  { code: DocumentType.APCreditMemo, label: "A/P Credit Memo", refType: "APCreditMemo", documentKey: "19" },
  { code: DocumentType.APDownPaymentInvoice, label: "A/P Down Payment Invoice", refType: "APDownPayment", documentKey: "204" },
  { code: DocumentType.InvTransferReq, label: "Inventory Transfer Request", refType: "TransferRequest", documentKey: "1250000001" },
  { code: DocumentType.InvTransfer, label: "Inventory Transfer", refType: "Transfer", documentKey: "67" },
  { code: DocumentType.GoodIssue, label: "Goods Issue", refType: "GoodsIssue", documentKey: "60" },
  { code: DocumentType.ProductionOrder, label: "Production Order", refType: "ProductionOrder", documentKey: "202" },
];

export function getReferencableDocumentByCode(code: number | string): (typeof REFERENCEABLE_DOCUMENTS)[0] | undefined {
  return REFERENCEABLE_DOCUMENTS.find((d) => d.code === code || d.code === Number(code));
}

export function getReferencableDocumentLabel(code: number | string): string {
  return getReferencableDocumentByCode(code)?.label ?? String(code);
}
