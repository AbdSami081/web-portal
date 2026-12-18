import { BaseSalesDocument } from "@/types/sales/salesDocuments.type";
import { OpenDownPaymentDocument } from "@/types/downPaymentDraw.type";
import apiClient from "@/lib/apiClient";
import { withDefaultBPLId } from "@/lib/sap/helpers/documentPayloadHelper";
import { withDocumentReferences } from "@/stores/useReferencedDocuments";

export const getQuotationDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/Quotations?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getSalesOrderDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/Orders?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getSalesDeliveryDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/DeliveryNote?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getARInvoiceDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/Invoices?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;
// console.log(res.data, "res.data")
// console.log(res.data.DocumentLines, "res.data.DocumentLines")
  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };


  return doc;
};

export const getSalesReturnDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/Returns?docNum=${docNum}&byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postQuotation = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Quotations?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postSalesReturn = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Returns?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postSalesOrder = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Orders?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postDelivery = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/DeliveryNote?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postARInvoice = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Invoices?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getQuotationByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Sales/GetQuotationByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getSalesOrderByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Sales/GetSalesOrderByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getSalesDeliveryByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Sales/getSalesDeliveryByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getARInvoiceByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Sales/GetInvoiceByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const getSalesReturnRequestByBP = async (cardCode: string, skip = 0, top = 20, documentMode?: string): Promise<any[] | null> => {
  const res = await apiClient.get(`api/Sales/GetReturnRequestByBP?cardCode=${cardCode}&skip=${skip}&top=${top}${documentMode ? `&documentMode=${documentMode}` : ""}`);
  return res.data || [];
};

export const patchQuotation = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/Quotations/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const patchSalesOrder = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/Orders/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const patchDeliveryNote = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/DeliveryNote/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const patchARInvoice = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/Invoices/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const postARReserveInvoice = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/ReserveInvoices?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchARReserveInvoice = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/ReserveInvoices/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeARReserveInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/ReserveInvoices/${docEntry}/Close`);
  return res.data;
};

export const patchSalesReturn = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/Returns/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeQuotation = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Quotations/${docEntry}/Close`);
  return res.data;
};

export const closeSalesOrder = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Orders/${docEntry}/Close`);
  return res.data;
};

export const closeDeliveryNote = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/DeliveryNote/${docEntry}/Close`);
  return res.data;
};

export const closeARInvoice = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Invoices/${docEntry}/Close`);
  return res.data;
};

export const closeSalesReturn = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/Returns/${docEntry}/Close`);
  return res.data;
};

export const getSalesReturnRequestDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/ReturnRequest/${docNum}?byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postReturnRequest = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/ReturnRequest?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchReturnRequestNote = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/ReturnRequest/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeReturnRequest = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/ReturnRequest/${docEntry}/Close`);
  return res.data;
};

export const getSalesCreditMemoDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/CreditNotes/${docNum}?byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const postCreditMemo = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/CreditNotes?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchCreditMemo = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/CreditNotes/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeCreditMemo = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/CreditNotes/${docEntry}/Close`);
  return res.data;
};

export const getARDownPaymentRequestDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Sales/DownPayments/${docNum}?byEntry=${byEntry}`);
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getARDownPaymentInvoiceDocument = async (docNum: number, byEntry = true): Promise<BaseSalesDocument | null> => {
  return getARDownPaymentRequestDocument(docNum, byEntry);
};

export const postARDownPayment = async (payload: any, asDraft = false): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/DownPayments?asDraft=${asDraft}`, withDefaultBPLId(payload));
  if (!res.data) return null;

  const doc: BaseSalesDocument = {
    ...res.data,
    comments: res.data.Comments ?? "",
    DocumentLines: (res.data.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const patchARDownPayment = async (docEntry: number, payload: any): Promise<any | null> => {
  const res = await apiClient.patch(`api/Sales/DownPayments/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const closeARDownPayment = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Sales/DownPayments/${docEntry}/Close`);
  return res.data;
};

export const getAttachment = async (filePath: string) => {
  const res = await apiClient.get(`api/Sales/DisplayAttachment?filePath=${encodeURIComponent(filePath)}`, {
    responseType: 'blob'
  });
  return res.data;
};

export const getDraftDocument = async (draftID: number): Promise<BaseSalesDocument | null> => {
  const res = await apiClient.get(`api/Draft/Drafts/${draftID}`);
  if (!res.data) return null;
  const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;

  const doc: BaseSalesDocument = {
    ...payload,
    comments: payload.Comments ?? "",
    DocumentLines: (payload.DocumentLines || []).map((line: any) => ({
      ...line,
    })),
  };

  return doc;
};

export const getOpenDownPaymentsToDraw = async (cardCode: string): Promise<OpenDownPaymentDocument[]> => {
  const res = await apiClient.get(`api/Sales/OpenDownPaymentsToDraw`, { params: { cardCode } });
  const data = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  return Array.isArray(data) ? data : [];
};

export { getDocumentsList } from "@/api+/sap/common/documentService";
