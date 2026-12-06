
import { DocumentType } from "@/types/master/DocumentType";
import {  SalesDocumentLine } from "@/types/sales/salesDocuments.type";

export interface DocumentConfig {
  type: DocumentType;
  title: string;
  enableDraft?: boolean;
  isDownPayment?: boolean;

  headerFields: {
    showValidUntil: boolean;
  };

  itemColumns: {
    showWarehouse: boolean;
    showDiscount: boolean;
    showBackorder: boolean;
  };

  isRowDisabled: (line: SalesDocumentLine, headerStatus: string) => boolean;
  isDisabledTable: (headerStatus: string) => boolean;
  hideSubmitButton: (headerStatus: string) => boolean;
}

export const quotationConfig: DocumentConfig = {
  type: DocumentType.Quotation,
  title: "Sales Quotation",
  enableDraft: true,
  headerFields: {
    showValidUntil: true
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: false,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close") return true; 
    if (line.IsClosed === "tYES") return true;
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
        return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const orderConfig: DocumentConfig = {
  type: DocumentType.Order,
  title: "Sales Order",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: true,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    if (line.OrderedQty && line.OrderedQty > 0) return true; 
    return false;
  },

  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
        return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const deliveryConfig: DocumentConfig = {
  type: DocumentType.Delivery,
  title: "Delivery",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: true,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    if (line.OrderedQty && line.OrderedQty > 0) return true; 
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
        return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};


export const returnConfig: DocumentConfig = {
  type: DocumentType.SalesReturn,
  title: "Sales Return",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: true,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    if (line.OrderedQty && line.OrderedQty > 0) return true; 
    return false;
  },

  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
        return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};


export const invoiceConfig: DocumentConfig = {
  type: DocumentType.ARInvoice,
  title: "A/R Invoice",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: true,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    if (line.OrderedQty && line.OrderedQty > 0) return true; 
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
        return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const returnRequestConfig: DocumentConfig = {
  type: DocumentType.ReturnRequest,
  title: "Sales Return Request",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: false,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const creditMemoConfig: DocumentConfig = {
  type: DocumentType.CreditMemo,
  title: "A/R Credit Memo",
  enableDraft: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: false,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const downPaymentRequestConfig: DocumentConfig = {
  type: DocumentType.DownPaymentRequest,
  title: "A/R Down Payment Request",
  enableDraft: true,
  isDownPayment: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: false,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const downPaymentInvoiceConfig: DocumentConfig = {
  type: DocumentType.DownPaymentInvoice,
  title: "A/R Down Payment Invoice",
  enableDraft: true,
  isDownPayment: true,
  headerFields: {
    showValidUntil: false
  },
  itemColumns: {
    showWarehouse: true,
    showDiscount: true,
    showBackorder: false,
  },
  isRowDisabled: (line, headerStatus) => {
    if (headerStatus === "bost_Close" || headerStatus === "bost_Cancel") return true;
    return false;
  },
  isDisabledTable: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  },
  hideSubmitButton: (headerStatus) => {
    return headerStatus === "bost_Close" || headerStatus === "bost_Cancel";
  }
};

export const getDocumentConfig = (type: DocumentType): DocumentConfig => {
  switch (type) {
    case DocumentType.Quotation: return quotationConfig;
    case DocumentType.Order: return orderConfig;
    case DocumentType.Delivery: return deliveryConfig;
    case DocumentType.SalesReturn:
    case DocumentType.Return: return returnConfig;
    case DocumentType.ARInvoice: return invoiceConfig;
    case DocumentType.ReturnRequest:
    case DocumentType.SalesReturnRequest: return returnRequestConfig;
    case DocumentType.CreditMemo:
    case DocumentType.ARCreditMemo: return creditMemoConfig;
    case DocumentType.DownPaymentRequest:
    case DocumentType.ARDownPaymentRequest: return downPaymentRequestConfig;
    case DocumentType.DownPaymentInvoice:
    case DocumentType.ARDownPaymentInvoice: return downPaymentInvoiceConfig;
    default: return quotationConfig; 
  }
};