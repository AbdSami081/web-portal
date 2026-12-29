import { DocumentType } from "./DocumentType";

export function getMasterTable(docType: number, pathname = ""): string {
  const path = pathname.toLowerCase();

  // DocumentType.DownPaymentRequest (204) is the SAME numeric value as
  // DocumentType.APDownPaymentInvoice (204), and DocumentType.PurchaseRequests
  // (1470000113) is the SAME value as DocumentType.APDownPaymentRequest (see
  // DocumentType.ts) - a plain switch on docType can't tell them apart.
  // Resolve both by the page's own route, same pathname-disambiguation pattern
  // already used for this exact collision in
  // lib/config/purchase/documentConfig.ts.
  if (docType === DocumentType.DownPaymentRequest && path.includes("apdownpaymentinvoice")) {
    return "ODPO"; // A/P Down Payment Invoice - different table from A/R's "ODPI" below
  }
  if (docType === DocumentType.PurchaseRequests && path.includes("apdownpaymentrequest")) {
    return "ODPO"; // A/P Down Payment Request - same object family as A/P Down Payment Invoice, not Purchase Requests' "OPRQ"
  }

  switch (docType) {
    case DocumentType.BusinessPartner:
      return "OCRD";

    case DocumentType.Quotation:
      return "OQUT";

    case DocumentType.Order:
      return "ORDR";

    case DocumentType.Delivery:
      return "ODLN";

    case DocumentType.ARInvoice:
      return "OINV";

    case DocumentType.InvTransfer:
      return "OWTR";

    case DocumentType.InvTransferReq:
      return "OWTQ";

    case DocumentType.IssueForProduction:
      return "OIGE";
 
    case DocumentType.ReceiptFromProduction:
      return "OIGN";

    case DocumentType.ProductionOrder:
      return "OWOR";

    case DocumentType.SalesReturn:
      return "ORDN";

    // Below: these document types had no case here before, so getDocumentUDFs()
    // got an empty tableName and returned [] without even calling the API -
    // header UDFs silently never showed up for any of them (confirmed live for
    // A/R Down Payment Request - "UDF Fields" panel came up empty).

    case DocumentType.CreditMemo: // ARCreditMemo (14) - same value
      return "ORIN";

    case DocumentType.DownPaymentInvoice: // ARDownPaymentInvoice (203) - same value
      return "ODPI";

    case DocumentType.DownPaymentRequest: // ARDownPaymentRequest (204) - same value
      // The apdownpaymentinvoice path is intercepted above before this switch
      // runs, so reaching here means the A/R Down Payment Request page.
      return "ODPI";

    case DocumentType.ReturnRequest: // SalesReturnRequest (234000031) - same value
      return "ORRR";

    case DocumentType.PurchaseRequests:
      // The apdownpaymentrequest path is intercepted above before this switch
      // runs, so reaching here means the actual Purchase Request page.
      return "OPRQ";

    case DocumentType.PurchaseQuotation:
      return "OPQT";

    case DocumentType.PurchaseOrder:
      return "OPOR";

    case DocumentType.GoodsReceiptPO:
      return "OPDN";

    case DocumentType.APInvoice: // APReserveInvoice (18) - same value
      return "OPCH";

    case DocumentType.APCreditMemo:
      return "ORPC";

    case DocumentType.GoodsReturn:
      return "ORPD";

    case DocumentType.GoodsReturnRequest:
      return "OPRR";

    case DocumentType.JournalEntry:
      return "OJDT";

    case DocumentType.JournalVoucher:
      return "OBTF";

    default:
      return "";
  }
}

export function getMasterLineTable(docType: number): string {
  switch (docType) {
    // Sales
    case 23: return "QUT1";          // Quotation
    case 17: return "RDR1";          // Sales Order
    case 15: return "DLN1";          // Delivery
    case 13: return "INV1";          // A/R Invoice
    case 16: return "RDN1";          // Sales Return
    case 14: return "RIN1";          // A/R Credit Memo
    case 203: return "DPI1";         // A/R Down Payment
    case 234000031: return "RRR1";   // Return Request
    // Purchase
    case 1470000113: return "PRQ1";  // Purchase Request
    case 54: return "PQT1";          // Purchase Quotation
    case 540000006: return "PQT1";
    case 22: return "POR1";          // Purchase Order
    case 20: return "PDN1";          // Goods Receipt PO
    case 21: return "RPD1";          // Goods Return
    case 19: return "RPC1";          // A/P Credit Memo
    case 18: return "PCH1";          // A/P Invoice
    case 204: return "DPO1";         // A/P Down Payment
    case 234000032: return "PRR1";   // Goods Return Request
    // Inventory / Production
    case 67: return "WTR1";          // Inventory Transfer
    case 1250000001: return "WTQ1";  // Inventory Transfer Request
    case 60: return "IGE1";          // Goods Issue
    case 59: return "IGN1";          // Goods Receipt
    case 202: return "WOR1";         // Production Order
    // Financials
    case 30: return "JDT1";          // Journal Entry
    case 28: return "BTF1";          // Journal Voucher
    default: return "";
  }
}