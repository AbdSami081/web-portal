import { PurchaseDocumentLine } from "@/types/purchase/purchaseDocuments.type";
import { resolveBranchId } from "./documentPayloadHelper";
import { pickLineUdfs } from "./lineUdfHelper";
import { applyDistributionFields } from "./distributionHelper";
import { sanitizeItemCode } from "./sanitizeItemCode";
import { useUoMStore } from "@/stores/useUoMStore";
import { resolveUoMEntryByCode } from "@/utils/inventoryUom";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";

function mapWTaxRowsForPayload() {
  return useWithholdingTaxStore.getState().rows.map((r) => ({
    WTCode: r.WTCode,
    TaxableAmount: r.TaxableAmount,
    WTAmount: r.WTAmount,
  }));
}

interface BuildPurchasePayloadOptions {
  data: any;
  lines: PurchaseDocumentLine[];
  docEntry?: number;
  lastLoadedDocType?: number | null;
  targetDocType: number;
  discountPercent?: number;
  freight?: number;
  rounding?: number;
  additionalExpenses?: Array<{ ExpenseCode: number; LineTotal: number; VatGroup?: string; TaxCode?: string }>;
  documentMode?: "items" | "service";
}

export interface BuildPurchasePatchPayloadOptions {
  data: any;
  lines?: PurchaseDocumentLine[];
  discountPercent?: number;
  freight?: number;
  rounding?: number;
  additionalExpenses?: Array<{ ExpenseCode: number; LineTotal: number; VatGroup?: string; TaxCode?: string }>;
  includeLines?: boolean;
  documentMode?: "items" | "service";
}

function withBaseLineNumber<T extends object>(entries: T[] | undefined, lineIndex: number): T[] | undefined {
  if (!entries || entries.length === 0) return undefined;
  return entries.map((entry) => ({ ...entry, BaseLineNumber: lineIndex }));
}

function mapLineExpenses(line: PurchaseDocumentLine) {
  const expenses: Array<{ ExpenseCode: number; LineTotal: number; VatGroup: string }> = [];

  if (line.Freight1Type && Number(line.Freight1LCAmount) > 0) {
    expenses.push({
      ExpenseCode: Number(line.Freight1Type),
      LineTotal: Number(line.Freight1LCAmount),
      VatGroup: line.Freight1TaxGroup || "",
    });
  }
  if (line.Freight2Type && Number(line.Freight2LCAmount) > 0) {
    expenses.push({
      ExpenseCode: Number(line.Freight2Type),
      LineTotal: Number(line.Freight2LCAmount),
      VatGroup: line.Freight2TaxGroup || "",
    });
  }
  if (line.Freight3Type && Number(line.Freight3LCAmount) > 0) {
    expenses.push({
      ExpenseCode: Number(line.Freight3Type),
      LineTotal: Number(line.Freight3LCAmount),
      VatGroup: line.Freight3TaxGroup || "",
    });
  }

  return expenses;
}

function mapPurchaseQuotationHeaderFields(data: Record<string, any>) {
  const payload: Record<string, any> = {};
  const simpleFields = [
    "ShipToCode", "PayToCode", "AddressExtension", "DocumentReferences",
    "JournalMemo", "PaymentMethod", "CentralBankIndicator", "PayDuMonth",
    "Project", "QRCodeFrom", "CancelDate", "Indicator", "FederalTaxID", "NumAtCard",
  ] as const;

  simpleFields.forEach((key) => {
    if (data[key] !== undefined && data[key] !== null) payload[key] = data[key];
  });

  if (data.ShipToAddress !== undefined && data.ShipToAddress !== null) {
    payload.Address2 = data.ShipToAddress;
  }
  if (data.BillToAddress !== undefined && data.BillToAddress !== null) {
    payload.Address = data.BillToAddress;
  }

  ["Confirmed", "CreateOnlineQuotation"].forEach((key) => {
    if (data[key] !== undefined && data[key] !== null) {
      payload[key] = data[key] ? "tYES" : "tNO";
    }
  });

  [
    "TransportationCode", "LanguageCode", "SalesPersonCode", "PaymentGroupCode",
    "ExtraMonth", "ExtraDays", "CashDiscountDateOffset",
  ].forEach((key) => {
    const value = data[key];
    if (value === undefined || value === null || value === "") return;
    const numericValue = Number(value);
    payload[key] = Number.isFinite(numericValue) ? numericValue : value;
  });

  return payload;
}

export function buildPurchaseDocumentPayload({
  data,
  lines,
  docEntry,
  lastLoadedDocType,
  targetDocType,
  discountPercent = 0,
  freight = 0,
  rounding = 0,
  additionalExpenses = [],
  documentMode,
}: BuildPurchasePayloadOptions) {
  const hasCopyFrom =
    docEntry &&
    Number(docEntry) > 0 &&
    lastLoadedDocType &&
    lastLoadedDocType !== targetDocType;

  const isPurchaseRequest = !!data.Requester;
  const uoms = useUoMStore.getState().uoms;

  return {
    ...mapPurchaseQuotationHeaderFields(data),
    ...pickLineUdfs(data),
    ...(!isPurchaseRequest && {
      CardCode: data.CardCode,
      CardName: data.CardName,
    }),
    ...(isPurchaseRequest && {
      Requester: data.Requester,
      RequesterName: data.RequesterName,
      ...(data.RequesterEmail && { RequesterEmail: data.RequesterEmail }),
      ...(data.SendNotification && { SendNotification: data.SendNotification }),
      // SAP Service Layer typo: header Required Date is "RequriedDate" (Purchase Request only).
      ...(data.RequiredDate && { RequriedDate: data.RequiredDate }),
    }),
    // Purchase Quotation also uses the misspelled Service Layer property when RequiredDate is set.
    ...(!isPurchaseRequest && data.RequiredDate && { RequriedDate: data.RequiredDate }),
    DocDate: data.DocDate,
    DocDueDate: data.ManualDueDate || data.DocDueDate,
    TaxDate: data.TaxDate,
    Comments: data.Comments,
    ...(() => {
      const branchId = resolveBranchId(data.BPL_IDAssignedToInvoice ?? data.BPLId);
      return branchId === undefined ? {} : { BPL_IDAssignedToInvoice: branchId, BPLId: branchId };
    })(),
    DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
    DiscountPercent: discountPercent || 0,
    Freight: freight || 0,
    Rounding: rounding || 0,
    DocumentLines: lines.map((line, index) => {
      const baseFields: Record<string, unknown> =
        documentMode === "service"
          ? {
              AccountCode: line.AccountCode || "",
              AccountName: line.AccountName || "",
              ItemDescription: line.Description || "",
              UnitPrice: Number(line.LineTotal) || 0,
              LineTotal: Number(line.LineTotal) || 0,
              DiscountPercent: Number(line.DiscountPercent) || 0,
              VatGroup: line.TaxCode || "",
            }
          : {
              ItemCode: sanitizeItemCode(line.ItemCode),
              Quantity: Number(line.Quantity) || 0,
              UnitPrice: Number(line.Price) || 0,
              DiscountPercent: Number(line.DiscountPercent) || 0,
              VatGroup: line.TaxCode || "",
              WarehouseCode: line.WarehouseCode || "",
              UoMCode: line.UoMCode || "",
              UoMEntry: resolveUoMEntryByCode(line.UoMCode, uoms),
            };
      baseFields.ItemType = documentMode === "service" ? "dit_Service" : "dit_Item";

      if (hasCopyFrom) {
        baseFields.BaseType = lastLoadedDocType;
        baseFields.BaseEntry = docEntry;
        baseFields.BaseLine = line.LineNum;
      } else if (!docEntry || Number(docEntry) <= 0) {
        baseFields.BaseType = -1;
        baseFields.BaseEntry = null;
        baseFields.BaseLine = null;
      }

      // Lines use correctly spelled "RequiredDate"; header alone uses SAP's "RequriedDate" typo.
      if (line.RequiredDate && (isPurchaseRequest || data.RequiredDate)) {
        baseFields.RequiredDate = line.RequiredDate;
      }

      if (documentMode !== "service") {
        if (line.FreeText) baseFields.FreeText = line.FreeText;
        if (line.Project) baseFields.ProjectCode = line.Project;
        if (line.LineVendor) baseFields.LineVendor = line.LineVendor;
      }
      applyDistributionFields(line, baseFields);

      const lineExpenses = mapLineExpenses(line);
      if (lineExpenses.length > 0) {
        baseFields.DocumentLineAdditionalExpenses = lineExpenses;
      }

      const serialNumbers = withBaseLineNumber(line.SerialNumbers, index);
      if (serialNumbers) baseFields.SerialNumbers = serialNumbers;
      const batchNumbers = withBaseLineNumber(line.BatchNumbers, index);
      if (batchNumbers) baseFields.BatchNumbers = batchNumbers;

      Object.assign(baseFields, pickLineUdfs(line));

      return baseFields;
    }),
    ...(additionalExpenses.length > 0 && {
      DocumentAdditionalExpenses: additionalExpenses.map((e) => ({
        ExpenseCode: e.ExpenseCode,
        LineTotal: e.LineTotal,
        VatGroup: e.VatGroup || e.TaxCode || "",
      })),
    }),
    ...(mapWTaxRowsForPayload().length > 0 && {
      WithholdingTaxDataCollection: mapWTaxRowsForPayload(),
    }),
  };
}

export function buildPurchaseDocumentPatchPayload({
  data,
  lines = [],
  discountPercent = 0,
  freight = 0,
  rounding = 0,
  additionalExpenses = [],
  includeLines = true,
  documentMode,
}: BuildPurchasePatchPayloadOptions) {
  const isPurchaseRequest = !!data.Requester;
  const uoms = useUoMStore.getState().uoms;

  return {
    ...mapPurchaseQuotationHeaderFields(data),
    ...pickLineUdfs(data),
    DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
    Comments: data.Comments,
    ...(data.DocDate && { DocDate: data.DocDate }),
    ...((data.ManualDueDate || data.DocDueDate) && { DocDueDate: data.ManualDueDate || data.DocDueDate }),
    ...(data.TaxDate && { TaxDate: data.TaxDate }),
    ...((isPurchaseRequest || data.RequiredDate) && data.RequiredDate && { RequriedDate: data.RequiredDate }),
    ...(data.RequesterEmail && { RequesterEmail: data.RequesterEmail }),
    ...(data.SendNotification && { SendNotification: data.SendNotification }),
    ...(includeLines && {
      DiscountPercent: discountPercent || 0,
      Freight: freight || 0,
      Rounding: rounding || 0,
    }),
    ...(includeLines && lines.length > 0 && {
      DocumentLines: lines.map((line, index) => {
        const baseFields: Record<string, unknown> =
          documentMode === "service"
            ? {
                AccountCode: line.AccountCode || "",
                AccountName: line.AccountName || "",
                ItemDescription: line.Description || "",
                UnitPrice: Number(line.LineTotal) || 0,
                LineTotal: Number(line.LineTotal) || 0,
                DiscountPercent: Number(line.DiscountPercent) || 0,
                VatGroup: line.TaxCode || "",
              }
            : {
                ItemCode: sanitizeItemCode(line.ItemCode),
                Quantity: Number(line.Quantity) || 0,
                UnitPrice: Number(line.Price) || 0,
                DiscountPercent: Number(line.DiscountPercent) || 0,
                VatGroup: line.TaxCode || "",
                WarehouseCode: line.WarehouseCode || "",
                UoMCode: line.UoMCode || "",
                UoMEntry: resolveUoMEntryByCode(line.UoMCode, uoms),
              };
        baseFields.ItemType = documentMode === "service" ? "dit_Service" : "dit_Item";

        if (line.LineNum !== undefined && line.LineNum >= 0) {
          baseFields.LineNum = line.LineNum;
        }

        if (line.RequiredDate && (isPurchaseRequest || data.RequiredDate)) {
          baseFields.RequiredDate = line.RequiredDate;
        }

        if (documentMode !== "service") {
          if (line.FreeText) baseFields.FreeText = line.FreeText;
          if (line.Project) baseFields.ProjectCode = line.Project;
          if (line.LineVendor) baseFields.LineVendor = line.LineVendor;
        }
        applyDistributionFields(line, baseFields);

        const lineExpenses = mapLineExpenses(line);
        if (lineExpenses.length > 0) {
          baseFields.DocumentLineAdditionalExpenses = lineExpenses;
        }

        const serialNumbers = withBaseLineNumber(line.SerialNumbers, index);
        if (serialNumbers) baseFields.SerialNumbers = serialNumbers;
        const batchNumbers = withBaseLineNumber(line.BatchNumbers, index);
        if (batchNumbers) baseFields.BatchNumbers = batchNumbers;

        Object.assign(baseFields, pickLineUdfs(line));

        return baseFields;
      }),
    }),
    ...(includeLines && additionalExpenses.length > 0 && {
      DocumentAdditionalExpenses: additionalExpenses.map((e) => ({
        ExpenseCode: e.ExpenseCode,
        LineTotal: e.LineTotal,
        VatGroup: e.VatGroup || e.TaxCode || "",
      })),
    }),
  };
}

