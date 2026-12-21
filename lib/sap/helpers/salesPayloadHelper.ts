import { SalesDocumentLine } from "@/types/sales/salesDocuments.type";
import { QuotationFormData } from "@/lib/schemas/quotationSchema";
import { DocumentType } from "@/types/master/DocumentType";
import { pickLineUdfs } from "./lineUdfHelper";
import { applyDistributionFields } from "./distributionHelper";
import { sanitizeItemCode } from "./sanitizeItemCode";
import { useUoMStore } from "@/stores/useUoMStore";
import { resolveUoMEntryByCode } from "@/utils/inventoryUom";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { DownPaymentDrawRow } from "@/types/downPaymentDraw.type";

function mapWTaxRowsForPayload() {
  return useWithholdingTaxStore.getState().rows.map((r) => ({
    WTCode: r.WTCode,
    TaxableAmount: r.TaxableAmount,
    WTAmount: r.WTAmount,
  }));
}

interface BuildSalesPayloadOptions {
  data: QuotationFormData;
  lines: SalesDocumentLine[];
  docEntry?: number;
  lastLoadedDocType?: DocumentType | null;
  targetDocType: DocumentType;
  discountPercent?: number;
  freight?: number;
  additionalExpenses?: Array<{ ExpenseCode: number; LineTotal: number; VatGroup?: string; TaxCode?: string }>;
  downPaymentType?: string;
  salesPersonCode?: number | null;
  documentMode?: "items" | "service";
  series?: number | null;
  downPaymentsToDraw?: DownPaymentDrawRow[];
  // ARInvoice and ARReserveInvoice share the same numeric DocumentType value (13 - same
  // Service Layer object code), so targetDocType alone can't tell them apart. This flag is
  // the only thing that sets SAP's real "ReserveInvoice" field (confirmed in Service Layer
  // $metadata on the shared "Document" entity type used by both Invoices and PurchaseInvoices).
  isReserveInvoice?: boolean;
}

function withBaseLineNumber<T extends object>(entries: T[] | undefined, lineIndex: number): T[] | undefined {
  if (!entries || entries.length === 0) return undefined;
  return entries.map((entry) => ({ ...entry, BaseLineNumber: lineIndex }));
}

function mapLineExpenses(line: SalesDocumentLine) {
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

export function buildSalesDocumentPayload({
  data,
  lines,
  docEntry,
  lastLoadedDocType,
  targetDocType,
  discountPercent = 0,
  freight = 0,
  additionalExpenses = [],
  downPaymentType,
  salesPersonCode,
  documentMode,
  series,
  downPaymentsToDraw = [],
  isReserveInvoice = false,
}: BuildSalesPayloadOptions) {
  const uoms = useUoMStore.getState().uoms;

  // SAP's Return Request (ORRR) object does not accept a Service-type document
  // ("Invalid value [ORRR.DocType]" confirmed live when documentMode === "service").
  // The Items/Service switch in the UI isn't restricted per document type, so force
  // Items mode here regardless of what the toggle/store currently holds.
  if (targetDocType === DocumentType.ReturnRequest) {
    documentMode = "items";
  }

  return {
    ...pickLineUdfs(data),
    CardCode: data.CardCode,
    CardName: data.CardName,
      DocType:
    documentMode === "service"
      ? "dDocument_Service"
      : "dDocument_Items",

    DocDate: data.DocDate,
    DocDueDate: data.DocDueDate,
    TaxDate: data.TaxDate,
    NumAtCard: data.NumAtCard || "",
    Comments: data.Comments,
    ...(downPaymentType
      ? { DownPaymentType: downPaymentType, DownPaymentPercentage: discountPercent || 0 }
      : { DiscountPercent: discountPercent || 0 }),
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
    ...(series != null && Number(series) > 0 && { Series: Number(series) }),
    ...(downPaymentsToDraw.length > 0 && {
      DownPaymentsToDraw: downPaymentsToDraw.map((row) => ({
        DocEntry: row.DocEntry,
        AmountToDraw: row.NetAmountToDraw,
        GrossAmountToDraw: row.GrossAmountToDraw,
      })),
    }),
    DocumentLines: lines.map((line, index) => {
      // const baseFields: Record<string, unknown> = {
      //   ItemCode: line.ItemCode,
      //   Quantity: Number(line.Quantity) || 0,
      //   UnitPrice: Number(line.Price) || 0,
      //   DiscountPercent: Number(line.DiscountPercent) || 0,
      //   VatGroup: line.TaxCode || "",
      //   WarehouseCode: line.WarehouseCode || "",
      //   UoMCode: line.UoMCode || "",
      //   AccountCode: line.AccountCode || "",
      //  AccountName: line.AccountName || "",
      //  Description: line.Description || "",
      // };
const baseFields: Record<string, unknown> =
  documentMode === "service"
    ? {
        AccountCode: line.AccountCode || "",
        AccountName: line.AccountName || "",
        Description: line.Description || "",
        LineTotal: Number(line.LineTotal) || 0,
          ItemDescription: line.Description || "",
        UnitPrice: Number(line.LineTotal) || 0,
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
      if (documentMode !== "service") {
        if (line.FreeText) baseFields.FreeText = line.FreeText;
        if (line.Project) baseFields.ProjectCode = line.Project;
      }
      applyDistributionFields(line, baseFields);
      if (
        line.BaseType != null &&
        Number(line.BaseType) !== -1 &&
        line.BaseEntry != null &&
        Number(line.BaseEntry) !== -1 &&
        line.BaseLine != null &&
        Number(line.BaseLine) !== -1
      ) {
        baseFields.BaseType = Number(line.BaseType);
        baseFields.BaseEntry = Number(line.BaseEntry);
        baseFields.BaseLine = Number(line.BaseLine);
      } else if (!docEntry || Number(docEntry) <= 0) {
        baseFields.BaseType = -1;
        baseFields.BaseEntry = null;
        baseFields.BaseLine = null;
      }

      const lineExpenses = mapLineExpenses(line);
      if (lineExpenses.length > 0) {
        baseFields.DocumentLineAdditionalExpenses = lineExpenses;
      }

      // "Advance Tax" removed - in SAP it is Freight 3 renamed, not a separate field; see mapLineExpenses above.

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
    ...(freight > 0 && { Freight: freight }),
    ...(isReserveInvoice && { ReserveInvoice: "tYES" }),
    ...(targetDocType === DocumentType.ARInvoice &&
      data.FatherType && {
        FatherType: data.FatherType,
        FatherCard: data.FatherCard || "",
      }),
    ...(mapWTaxRowsForPayload().length > 0 && {
      WithholdingTaxDataCollection: mapWTaxRowsForPayload(),
    }),
  };
}


export function buildSalesDocumentPatchPayload({
  data,
  lines,
  discountPercent = 0,
  freight = 0,
  additionalExpenses = [],
  downPaymentType,
  includeLines = true,
  targetDocType,
  salesPersonCode,
  documentMode = "items",
  isReserveInvoice = false,
}: Pick<
  BuildSalesPayloadOptions,
  "data" | "lines" | "discountPercent" | "freight" | "additionalExpenses" | "downPaymentType" | "salesPersonCode"
> & { includeLines?: boolean; targetDocType?: DocumentType; documentMode?: "items" | "service"; isReserveInvoice?: boolean }) {
  const uoms = useUoMStore.getState().uoms;

  // Same ReturnRequest restriction as buildSalesDocumentPayload above - see note there.
  if (targetDocType === DocumentType.ReturnRequest) {
    documentMode = "items";
  }

  return {
    ...pickLineUdfs(data),
    ...(isReserveInvoice && { ReserveInvoice: "tYES" }),
      DocType:
    documentMode === "service"
      ? "dDocument_Service"
      : "dDocument_Items",
    Comments: data.Comments,
    ...(data.DocDate && { DocDate: data.DocDate }),
    ...(data.DocDueDate && { DocDueDate: data.DocDueDate }),
    ...(data.TaxDate && { TaxDate: data.TaxDate }),
    ...(data.NumAtCard !== undefined && { NumAtCard: data.NumAtCard || "" }),
     ...(downPaymentType
      ? { DownPaymentType: downPaymentType, DownPaymentPercentage: discountPercent || 0 }
      : includeLines
        ? { DiscountPercent: discountPercent || 0 }
        : {}),
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
    ...(includeLines && {
      DocumentLines: lines.map((line, index) => {
        // const baseFields: Record<string, unknown> = {
        //   ItemCode: line.ItemCode,
        //   Quantity: Number(line.Quantity) || 0,
        //   UnitPrice: Number(line.Price) || 0,
        //   DiscountPercent: Number(line.DiscountPercent) || 0,
        //   VatGroup: line.TaxCode || "",
        //   WarehouseCode: line.WarehouseCode || "",
        //   UoMCode: line.UoMCode || "",
        // };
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
        if (documentMode !== "service") {
          if (line.FreeText) baseFields.FreeText = line.FreeText;
          if (line.Project) baseFields.ProjectCode = line.Project;
        }
        applyDistributionFields(line, baseFields);
        if (line.LineNum !== undefined && line.LineNum >= 0) {
          baseFields.LineNum = line.LineNum;
        }

        const lineExpenses = mapLineExpenses(line);
        if (lineExpenses.length > 0) {
          baseFields.DocumentLineAdditionalExpenses = lineExpenses;
        }

        // "Advance Tax" removed - in SAP it is Freight 3 renamed, not a separate field; see mapLineExpenses above.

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
    ...(includeLines && freight > 0 && { Freight: freight }),
    ...(targetDocType === DocumentType.ARInvoice &&
      data.FatherType && {
        FatherType: data.FatherType,
        FatherCard: data.FatherCard || "",
      }),
    // Only AR Down Payment's update path carries WithholdingTaxDataCollection on the
    // backend (SalesUpdateDto) - AR Invoice/Credit Memo updates are locked to a narrow
    // comments/attachments-only DTO once posted, so the WTax table stays view-only there
    // (see PostedDocumentUpdateDto). Always resend the full array (even empty) here since
    // Service Layer replaces rather than merges this collection.
    ...(downPaymentType && {
      WithholdingTaxDataCollection: mapWTaxRowsForPayload(),
    }),
  };
}
