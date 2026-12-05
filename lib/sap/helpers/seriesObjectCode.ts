import { DocumentType } from "@/types/master/DocumentType";

/**
 * DocumentType.APDownPaymentRequest and DocumentType.PurchaseRequests share the same
 * numeric enum value (1470000113) in this app, so they can't be told apart by `docType`
 * alone — same collision already handled by `isPurchaseRequest` in PurchaseVendorHeader.tsx.
 * The real SAP Service Layer object code for A/P Down Payment Request is "204" (see
 * PurchaseController.cs: PostDocumentWithAttachmentsAsync("PurchaseDownPayments", ..., "204")).
 * Every other in-scope document type's enum value already matches its real SAP object code.
 */
export function resolveSeriesObjectCode(docType: DocumentType, pathname = ""): string {
  if (
    (docType as number) === DocumentType.APDownPaymentRequest &&
    pathname.toLowerCase().includes("apdownpaymentrequest")
  ) {
    return "204";
  }
  return String(docType);
}
