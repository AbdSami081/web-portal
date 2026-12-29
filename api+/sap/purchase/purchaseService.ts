import apiClient from "@/lib/apiClient";
import { BasePurchaseDocument } from "@/types/purchase/purchaseDocuments.type";
import { OpenDownPaymentDocument } from "@/types/downPaymentDraw.type";
import { withDefaultBPLId } from "@/lib/sap/helpers/documentPayloadHelper";
import { withDocumentReferences } from "@/stores/useReferencedDocuments";

// Close functions
export const closePurchaseQuotation = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseQuotations/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseOrder = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseOrders/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseDeliveryNote = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDeliveryNotes/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseInvoices/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseReturn = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseReturns/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseCreditNote = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseCreditNotes/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseRequest = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseRequests/${docEntry}/Close`);
  return res.data;
};

export const closePurchaseDownPayment = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDownPayments/${docEntry}/Close`);
  return res.data;
};

export const closeGoodsReturnRequest = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/GoodsReturnRequest/${docEntry}/Close`);
  return res.data;
};

// Cancel functions
export const cancelPurchaseRequest = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseRequests/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseQuotation = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseQuotations/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseOrder = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseOrders/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseDeliveryNote = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDeliveryNotes/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseInvoices/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseReturn = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseReturns/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseCreditNote = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseCreditNotes/${docEntry}/Cancel`);
  return res.data;
};

export const cancelPurchaseDownPayment = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDownPayments/${docEntry}/Cancel`);
  return res.data;
};

export const cancelGoodsReturnRequest = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/GoodsReturnRequest/${docEntry}/Cancel`);
  return res.data;
};

export const cancelReservePurchaseInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/ReservePurchaseInvoices/${docEntry}/Cancel`);
  return res.data;
};

export const getPurchaseQuotationDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseQuotation?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getPurchaseRequestDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseRequests?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getPurchaseOrderDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseOrders?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getPurchaseDeliveryDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseDeliveryNotes?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getAPInvoiceDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseInvoices?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getPurchaseReturnDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/Returns?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postPurchaseOrder = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseOrders?asDraft=${asDraft}`, payload, {
    headers: {
      Prefer: "return-no-content",
    },
  });

  if (res.status === 204) {
    return {
      isDraft: true,
    };
  }
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchPurchaseOrder = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseOrders/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postPurchaseRequest = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/PurchaseRequests?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchPurchaseRequest = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseRequests/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postPurchaseQuotation = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseQuotations?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchPurchaseQuotation = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseQuotations/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postPurchaseGRPO = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDeliveryNotes?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchGRPO = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseDeliveryNotes/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postPurchaseInvoice = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseInvoices?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchPurchaseInvoice = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseInvoices/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const getPurchaseQuotation = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseInvoices/${docEntry}`, withDocumentReferences(payload));
  return res.data || [];
};

export const getPurchaseQuotationByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetPurchaseQuotationsByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getPurchaseOrderByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetPurchaseOrderByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getPurchaseDeliveryByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetGRPOByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getPurchaseRequestsByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetPurchaseRequestsByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getPurchaseInvoiceByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetPurchaseInvoiceByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getGoodsReturnRequestByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Purchase/GetGoodsReturnRequestByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getAPCreditMemoDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseCreditNotes?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };
  return doc;
};

export const getGoodsReturnDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseReturns?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };
  return doc;
};

export const getGoodsReturnRequestDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/GoodsReturnRequest?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };
  return doc;
};

export const getAPDownPaymentRequestDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseDownPayments?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };
  return doc;
};

export const getAPDownPaymentInvoiceDocument = async (docNum: number, byEntry = true): Promise<BasePurchaseDocument | null> => {
  const res = await apiClient.get(`api/Purchase/PurchaseDownPayments?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
  const doc: BasePurchaseDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };
  return doc;
};

export const postApCreditMemo = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseCreditNotes?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchApCreditMemo = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseCreditNotes/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postGoodsReturn = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseReturns?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchGoodsReturn = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseReturns/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postGoodsReturnRequest = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/GoodsReturnRequest?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchGoodsReturnRequest = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/GoodsReturnRequest/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postAPDownPaymentInvoice = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDownPayments?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchAPDownPaymentInvoice = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseDownPayments/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postAPDownPaymentRequest = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/PurchaseDownPayments?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchAPDownPaymentRequest = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/PurchaseDownPayments/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postReservePurchaseInvoice = async (data: any, asDraft = false): Promise<any> => {
  const res = await apiClient.post(`api/Purchase/ReservePurchaseInvoices?asDraft=${asDraft}`, withDefaultBPLId(data));
  return res.data;
};

export const patchReservePurchaseInvoice = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Purchase/ReservePurchaseInvoices/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeReservePurchaseInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Purchase/ReservePurchaseInvoices/${docEntry}/Close`);
  return res.data;
};

export const getOpenDownPaymentsToDraw = async (cardCode: string): Promise<OpenDownPaymentDocument[]> => {
  const res = await apiClient.get(`api/Purchase/OpenDownPaymentsToDraw`, { params: { cardCode } });
  const data = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  return Array.isArray(data) ? data : [];
};
