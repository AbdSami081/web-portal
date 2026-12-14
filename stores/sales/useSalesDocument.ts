import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { BusinessPartner } from "../../types/sales/businessPartner.type";
import {
  BaseSalesDocument,
  DocCurrency,
  SalesDocumentLine,
} from "@/types/sales/salesDocuments.type";
import { calculateFreightTax } from "@/utils/taxCalculations";
import { useMasterDataStore } from "./useMasterDataStore";
import { DocumentType } from "@/types/master/DocumentType";
import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
import { useUoMStore } from "@/stores/useUoMStore";
import { resolveSerialBatchFlags } from "@/lib/sap/helpers/serialBatchHelper";
import { pickLineUdfs } from "@/lib/sap/helpers/lineUdfHelper";
import { getChartOfAccounts } from "@/api+/sap/financial/financialService";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { DownPaymentDrawRow } from "@/types/downPaymentDraw.type";

interface SalesDocumentStore {
  docType: DocumentType;
  customer: BusinessPartner | null;
  lines: SalesDocumentLine[];
  docDate: string;
  docDueDate: string;
  taxDate: string;
  comments: string;
  freight: number;
  rounding: number;
  discountPercent: number;
  isDownPayment: boolean;
  currency: DocCurrency;
  DocEntry: number;
  DocNum: number;
  TotalBeforeDiscount: number;
  TaxTotal: number;
  discSum: number;
  DocTotal: number;
  TotalFreight: number;
  totalDownPayment: number;
  totalDownPaymentTax: number;
  downPaymentsToDraw: DownPaymentDrawRow[];
  paidToDate: number;
  DocumentStatus: string;
  salesPersonCode: number | null;
  additionalExpenses: {
    ExpenseCode: number;
    LineTotal: number;
    TaxCode?: string;
    VatGroup?: string;
    Remarks?: string;
  }[];
  attachments: {
    LineNum: number;
    SourcePath: string;
    FileName: string;
    AttachmentDate: string;
    FreeText: string;
    CopyToTarget: boolean;
    File?: File;
  }[];
  udfs: Record<string, any>;
  isCopying: boolean;
  lastLoadedDocType: number | null;
  loadedDraftData: any | null;
  setLoadedDraftData: (data: any) => void;
  setIsCopying: (val: boolean) => void;

  fieldAccess: string[];
  setFieldAccess: (fields: string[]) => void;
  seriesError: string | null;
  setSeriesError: (error: string | null) => void;
  setCustomer: (c: BusinessPartner) => void;
  setDocDate: (d: string) => void;
  setDocDueDate: (d: string) => void;
  setTaxDate: (d: string) => void;
  setComments: (text: string) => void;
  setFreight: (f: number) => void;
  setRounding: (r: number) => void;
  setDiscountPercent: (p: number) => void;
  setIsDownPayment: (v: boolean) => void;
  setDiscountSum: (s: number) => void;
  setCurrency: (c: DocCurrency) => void;
  setSalesPersonCode: (code: number | null) => void;

  setDocTotal: (dt: number) => void;
  setDownPaymentsToDraw: (rows: DownPaymentDrawRow[]) => void;
  setPaidToDate: (amount: number) => void;

  addLine: (line: SalesDocumentLine) => void;
  addLines: (lines: SalesDocumentLine[]) => void;
  updateLine: (itemCode: string, updated: Partial<SalesDocumentLine>) => void;
  updateLineByIndex: (index: number, updated: Partial<SalesDocumentLine>) => void;
  copyFieldToLinesBelow: (fromIndex: number, field: keyof SalesDocumentLine, value: unknown) => void;
  setLineSerials: (
    itemCode: string,
    serials: { InternalSerialNumber: string }[],
  ) => void;
  setLineBatches: (
    itemCode: string,
    batches: { BatchNumber: string; Quantity: number }[],
  ) => void;
  removeLine: (itemCode: string) => void;
  removeLineByIndex: (index: number) => void;

  documentMode: "items" | "service";
  setDocumentMode: (mode: "items" | "service") => void;
  calculateTotals: () => void;
  reset: () => void;
  loadFromDocument: (doc: any, type?: number, isCopy?: boolean) => void;
  clearLines: () => void;
  setTaxTotal: (TaxTotal: number) => void;

  setAdditionalExpenses: (
    exp: {
      ExpenseCode: number;
      LineTotal: number;
      TaxCode?: string;
      VatGroup?: string;
      Remarks?: string;
    }[],
  ) => void;

  addAttachment: (file: File) => void;
  updateAttachment: (
    lineNum: number,
    updated: Partial<{
      FreeText: string;
      CopyToTarget: boolean;
      SourcePath: string;
    }>,
  ) => void;
  removeAttachment: (lineNum: number) => void;
}

const parseSafe = (val: any): number => {
  if (val === undefined || val === null) return 0;
  const n = parseFloat(String(val).replace(/,/g, ""));
  return isNaN(n) ? 0 : n;
};

export const useSalesDocument = create<SalesDocumentStore>()(
  devtools((set, get) => ({
    docType: DocumentType.Quotation,
    customer: null,
    lines: [],
    docDate: new Date().toISOString().split("T")[0],
    docDueDate: new Date().toISOString().split("T")[0],
    taxDate: new Date().toISOString().split("T")[0],
    comments: "",
    freight: 0,
    rounding: 0,
    discountPercent: 0,
    isDownPayment: false,
    currency: "USD",

    TotalBeforeDiscount: 0,
    TaxTotal: 0,
    discSum: 0,
    DocTotal: 0,
    TotalFreight: 0,
    totalDownPayment: 0,
    totalDownPaymentTax: 0,
    downPaymentsToDraw: [],
    paidToDate: 0,
    DocumentStatus: "bost_Open",
    salesPersonCode: null,
    DocEntry: 0,
    DocNum: 0,
    lastLoadedDocType: null,
    additionalExpenses: [],
    attachments: [],
    udfs: {},
    isCopying: false,
    loadedDraftData: null,
    fieldAccess: [],
    seriesError: null,
    documentMode: "items",

    setDocumentMode: (mode) => set({ documentMode: mode }),
    setFieldAccess: (fields) => set({ fieldAccess: fields }),
    setSeriesError: (error) => set({ seriesError: error }),
    setLoadedDraftData: (data) => set({ loadedDraftData: data }),
    setIsCopying: (val) => set({ isCopying: val }),
    setCustomer: (c) => set({ customer: c }),
    setDocDate: (d) => set({ docDate: d }),
    setDocDueDate: (d) => set({ docDueDate: d }),
    setTaxDate: (d) => set({ taxDate: d }),
    setComments: (text) => set({ comments: text }),
    setFreight: (f) => {
      set({ freight: parseSafe(f) });
      get().calculateTotals();
    },

    setRounding: (r) => {
      set({ rounding: parseSafe(r) });
      get().calculateTotals();
    },
    setDiscountPercent: (p) => {
      const percent = Math.min(100, Math.max(0, parseSafe(p)));
      const { TotalBeforeDiscount } = get();
      const amount = (TotalBeforeDiscount * percent) / 100;
      set({ discountPercent: percent, discSum: amount });
      get().calculateTotals();
    },
    setDiscountSum: (amount: number) => {
      const amt = parseSafe(amount);
      const { TotalBeforeDiscount } = get();
      const percent =
        TotalBeforeDiscount > 0 ? (amt / TotalBeforeDiscount) * 100 : 0;
      set({ discSum: amt, discountPercent: percent });
      get().calculateTotals();
    },
    setIsDownPayment: (v) => {
      set({ isDownPayment: !!v });
      get().calculateTotals();
    },
    setCurrency: (c) => set({ currency: c }),
    setSalesPersonCode: (code) => set({ salesPersonCode: code }),
    setDocTotal: (dt) => set({ DocTotal: parseSafe(dt) }),
    setDownPaymentsToDraw: (rows) => {
      const totalDownPayment = rows.reduce((sum, r) => sum + parseSafe(r.NetAmountToDraw), 0);
      const totalDownPaymentTax = rows.reduce((sum, r) => sum + parseSafe(r.TaxAmountToDraw), 0);
      set({ downPaymentsToDraw: rows, totalDownPayment, totalDownPaymentTax });
      get().calculateTotals();
    },
    setPaidToDate: (amount) => set({ paidToDate: parseSafe(amount) }),
    setTaxTotal: (tt) => set({ TaxTotal: parseSafe(tt) }),

    addLine: (line) => {
      const existingLine = line.ItemCode
        ? get().lines.find((l) => l.ItemCode === line.ItemCode)
        : undefined;
      if (existingLine) {
        get().updateLine(existingLine.ItemCode, {
          ...existingLine,
          Quantity: existingLine.Quantity + line.Quantity,
          LineTotal: existingLine.Quantity * line.Price,
          Price: line.Price,
        });
      } else {
        set((s) => ({ lines: [...s.lines, line] }), false, "addLine");
        get().calculateTotals();
      }
    },

    // Bulk variant of addLine — merges all new lines into state in a single
    // set() + single calculateTotals() call, so pasting thousands of rows
    // doesn't re-copy the whole lines array (and recompute totals) once per
    // row. Same ItemCode-merge semantics as addLine, just batched.
    addLines: (newLines) => {
      set((s) => {
        const lines = [...s.lines];
        const indexByItemCode = new Map<string, number>();
        lines.forEach((l, idx) => indexByItemCode.set(l.ItemCode, idx));

        for (const line of newLines) {
          const existingIdx = line.ItemCode ? indexByItemCode.get(line.ItemCode) : undefined;
          if (existingIdx !== undefined) {
            const existing = lines[existingIdx];
            lines[existingIdx] = {
              ...existing,
              Quantity: existing.Quantity + line.Quantity,
              LineTotal: existing.Quantity * line.Price,
              Price: line.Price,
            };
          } else {
            lines.push(line);
            indexByItemCode.set(line.ItemCode, lines.length - 1);
          }
        }

        return { lines };
      }, false, "addLines");
      get().calculateTotals();
    },

    updateLine: (itemCode, updated) => {
      set(
        (s) => {
          const lines = s.lines.map((line) => {
            if (line.ItemCode === itemCode) {
              const updatedLine = { ...line, ...updated };
              if (get().documentMode === "items") {
                const qty = parseSafe(updatedLine.Quantity);
                const price = parseSafe(updatedLine.Price);
                updatedLine.LineTotal = qty * price;
              }
              return updatedLine;
            }
            return line;
          });
          return { lines };
        },
        false,
        "updateLine",
      );
      get().calculateTotals();
    },

    updateLineByIndex: (index, updated) => {
      set(
        (s) => {
          if (index < 0 || index >= s.lines.length) return s;
          const lines = [...s.lines];
          const updatedLine = { ...lines[index], ...updated };
          if (get().documentMode === "items") {
            const qty = parseSafe(updatedLine.Quantity);
            const price = parseSafe(updatedLine.Price);
            updatedLine.LineTotal = qty * price;
          }
          lines[index] = updatedLine;
          return { lines };
        },
        false,
        "updateLineByIndex",
      );
      get().calculateTotals();
    },

    copyFieldToLinesBelow: (fromIndex, field, value) => {
      set((s) => ({
        lines: s.lines.map((line, i) =>
          i > fromIndex && line.IsClosed !== "tYES" ? { ...line, [field]: value } : line
        ),
      }));
      get().calculateTotals();
    },

    setLineSerials: (itemCode, serials) => {
      set(
        (s) => ({
          lines: s.lines.map((line) =>
            line.ItemCode === itemCode
              ? { ...line, SerialNumbers: serials }
              : line,
          ),
        }),
        false,
        "setLineSerials",
      );
    },

    setLineBatches: (itemCode, batches) => {
      set(
        (s) => ({
          lines: s.lines.map((line) =>
            line.ItemCode === itemCode
              ? { ...line, BatchNumbers: batches }
              : line,
          ),
        }),
        false,
        "setLineBatches",
      );
    },

    removeLine: (itemCode) => {
      set(
        (s) => {
          const lines = s.lines.filter((line) => line.ItemCode !== itemCode);
          return { lines };
        },
        false,
        "removeLine",
      );
      get().calculateTotals();
    },
    removeLineByIndex: (index) => {
      set(
        (s) => ({ lines: s.lines.filter((_, i) => i !== index) }),
        false,
        "removeLineByIndex",
      );
      get().calculateTotals();
    },

    calculateTotals: () => {
      const {
        lines,
        freight,
        rounding,
        additionalExpenses,
        discountPercent,
        isDownPayment,
        totalDownPayment,
        totalDownPaymentTax,
        downPaymentsToDraw,
      } = get();
      const { freightsWithCharges } = useMasterDataStore.getState();
      const headerDiscountPercent = isDownPayment ? 0 : discountPercent;

      let overallTotalBeforeDiscount = 0;
      let overallLineFreightAmount = 0;

      const processedLines = lines.map((line: SalesDocumentLine) => {
        const quantity = parseSafe(line.Quantity);
        const unitPrice = parseSafe(line.Price);
        const lineDiscountPercent = parseSafe(line.DiscountPercent);
        const itemTaxRate = parseSafe(line.TaxRate);

        const lineSubtotal =
          get().documentMode === "service"
            ? parseSafe(line.LineTotal)
            : parseSafe(line.Quantity) * parseSafe(line.Price);
        const lineDiscountAmount = (lineSubtotal * lineDiscountPercent) / 100;
        const lineAmountAfterDiscount = lineSubtotal - lineDiscountAmount;

        const headerDiscountShareOfLine =
          (lineAmountAfterDiscount * headerDiscountPercent) / 100;
        const lineTaxableAmount =
          lineAmountAfterDiscount - headerDiscountShareOfLine;
        const itemTaxAmount = lineTaxableAmount * (itemTaxRate / 100);

        const f1 = calculateFreightTax(
          parseSafe(line.Freight1LCAmount),
          line.Freight1TaxGroup || "",
          freightsWithCharges,
        );
        const f2 = calculateFreightTax(
          parseSafe(line.Freight2LCAmount),
          line.Freight2TaxGroup || "",
          freightsWithCharges,
        );
        const f3 = calculateFreightTax(
          parseSafe(line.Freight3LCAmount),
          line.Freight3TaxGroup || "",
          freightsWithCharges,
        );

        const lineFreightSubtotal =
          parseSafe(line.Freight1LCAmount) +
          parseSafe(line.Freight2LCAmount) +
          parseSafe(line.Freight3LCAmount);
        const lineFreightTaxTotal = f1.taxAmount + f2.taxAmount + f3.taxAmount;

        overallTotalBeforeDiscount += lineAmountAfterDiscount;
        overallLineFreightAmount += lineFreightSubtotal;

        return {
          ...line,
          Quantity: quantity,
          Price: unitPrice,
          TaxAmount:
            Number((itemTaxAmount + lineFreightTaxTotal).toFixed(2)) || 0,
          ...(get().documentMode === "service"
            ? {}
            : {
                LineTotal:
                  Number(
                    (
                      lineAmountAfterDiscount +
                      lineFreightSubtotal +
                      itemTaxAmount +
                      lineFreightTaxTotal
                    ).toFixed(2),
                  ) || 0,
              }),
        };
      });

      const totalAdditionalExpenses = additionalExpenses.reduce(
        (sum, e) => sum + parseSafe(e.LineTotal),
        0,
      );

      const totalTaxAmount = processedLines.reduce(
        (sum, line) => sum + (line.TaxAmount || 0),
        0,
      );
      const totalFreightAmount = parseSafe(freight) + overallLineFreightAmount;
      const calculatedDiscSum =
        (overallTotalBeforeDiscount * discountPercent) / 100;

      const downPaymentTax = (totalTaxAmount * discountPercent) / 100;

      // A drawn down payment was already taxed in full when it was originally
      // invoiced/paid - so this invoice's own Tax must only apply to the portion
      // of TotalBeforeDiscount not already covered by the down payment, otherwise
      // that slice of value gets taxed twice (confirmed against a live SAP B1
      // invoice). While a draw is active in this session, totalDownPaymentTax
      // carries the exact Tax Amount To Draw from the picker (the same figure
      // SAP itself tracks per down payment) - use that directly. Once the
      // document is reloaded fresh (downPaymentsToDraw empty) only the net
      // totalDownPayment survives the round-trip, so fall back to prorating by
      // its share of TotalBeforeDiscount, which is exact whenever a single tax
      // rate applies and a close approximation otherwise.
      const downPaymentTaxReduction = isDownPayment
        ? 0
        : downPaymentsToDraw.length > 0
          ? Math.min(totalTaxAmount, parseSafe(totalDownPaymentTax))
          : overallTotalBeforeDiscount > 0
            ? (totalTaxAmount * parseSafe(totalDownPayment)) / overallTotalBeforeDiscount
            : 0;
      const effectiveTaxTotal = Math.max(0, totalTaxAmount - downPaymentTaxReduction);

      const finalDocTotal = isDownPayment
        ? calculatedDiscSum + downPaymentTax
        : overallTotalBeforeDiscount +
          effectiveTaxTotal +
          totalFreightAmount +
          parseSafe(rounding) +
          totalAdditionalExpenses -
          calculatedDiscSum -
          parseSafe(totalDownPayment);

      set({
        lines: processedLines,
        TotalBeforeDiscount: parseSafe(overallTotalBeforeDiscount),
        TaxTotal: parseSafe(isDownPayment ? totalTaxAmount : effectiveTaxTotal),
        TotalFreight: totalFreightAmount,
        discSum: calculatedDiscSum,
        DocTotal: parseSafe(finalDocTotal),
      });

      if (useWithholdingTaxStore.getState().rows.length > 0) {
        useWithholdingTaxStore.getState().recalculateForBaseAmount(processedLines);
      }
    },

    reset: () => {
      useWithholdingTaxStore.getState().reset();
      set({
        customer: null,
        lines: [],
        docDate: new Date().toISOString().split("T")[0],
        docDueDate: new Date().toISOString().split("T")[0],
        taxDate: new Date().toISOString().split("T")[0],
        comments: "",
        freight: 0,
        rounding: 0,
        discountPercent: 0,
        isDownPayment: false,
        TotalBeforeDiscount: 0,
        TaxTotal: 0,
        discSum: 0,
        DocTotal: 0,
        totalDownPayment: 0,
        totalDownPaymentTax: 0,
        downPaymentsToDraw: [],
        paidToDate: 0,
        DocEntry: 0,
        DocNum: 0,
        DocumentStatus: "bost_Open",
        salesPersonCode: null,
        docType: DocumentType.Quotation,
        lastLoadedDocType: null,
        currency: "USD",
        additionalExpenses: [],
        attachments: [],
        udfs: {},
        isCopying: false,
        loadedDraftData: null,
        documentMode: "items",
        seriesError: null,
      });
    },

    clearLines: () => {
      set(
        (s) => ({
          lines: [],
          TotalBeforeDiscount: 0,
          TaxTotal: 0,
          DocTotal: 0,
        }),
        false,
        "clearLines",
      );
    },

    loadFromDocument: (doc: any, type?: number, isCopy?: boolean) => {
      console.log("Loading document into store:", doc, "Type:", type, "IsCopy:", isCopy);
      useWithholdingTaxStore.getState().reset();
      const rawLines = doc.DocumentLines || doc.lines || [];
      const uoms = useUoMStore.getState().uoms || [];

      const mappedLines = rawLines.map((line: any, index: number) => {
        const qty = parseSafe(line.Quantity);
        const price = parseSafe(line.UnitPrice || line.Price);
        let discount = parseSafe(line.DiscountPercent);
        if (discount < 0) discount = 0;
        const taxRate = parseSafe(line.TaxPercentagePerRow || line.VatPrcnt);

        const lineSubtotal = qty * price;
        const discountAmount = (lineSubtotal * discount) / 100;
        const calculatedTax = (lineSubtotal - discountAmount) * (taxRate / 100);

        return {
          ...pickLineUdfs(line),
          LineNum: line.LineNum !== undefined ? line.LineNum : index,
          ItemCode: line.ItemCode,
          ItemName: line.ItemDescription || line.ItemName || "",
          AccountCode: line.AccountCode || "",
          AccountName: line.AccountName || "",
          Description: line.Description || line.ItemDescription || "",
          FreeText: line.FreeText || "",
          Project: line.ProjectCode || line.Project || "",
          CostingCode: line.CostingCode || "",
          CostingCode2: line.CostingCode2 || "",
          CostingCode3: line.CostingCode3 || "",
          CostingCode4: line.CostingCode4 || "",
          CostingCode5: line.CostingCode5 || "",
          COGSCostingCode: line.COGSCostingCode || "",
          COGSCostingCode2: line.COGSCostingCode2 || "",
          COGSCostingCode3: line.COGSCostingCode3 || "",
          COGSCostingCode4: line.COGSCostingCode4 || "",
          COGSCostingCode5: line.COGSCostingCode5 || "",

          Quantity: qty,
          Price: price,
          DiscountPercent: discount,
          TaxRate: taxRate,
          LineTotal:
            parseSafe(line.LineTotal) ||
            lineSubtotal - discountAmount + calculatedTax,
          ManSerNum: line.ManSerNum || (line.SerialNumbers?.length ? "Y" : ""),
          ManBtchNum: line.ManBtchNum || (line.BatchNumbers?.length ? "Y" : ""),
          SerialNumbers: line.SerialNumbers || [],
          BatchNumbers: line.BatchNumbers || [],
          WarehouseCode: line.WarehouseCode || "",
          TaxAmount: parseSafe(line.TaxTotal || line.TaxSum) || calculatedTax,
          UoMCode:
            resolveUoMFromCandidates(
              uoms,
              line.UoMCode,
              line.UoMGroupEntry,
              line.UnitsOfMeasurment,
            ) ||
            line.UoMCode ||
            "",
          MeasureUnit: line.MeasureUnit || "",
          TaxCode: line.VatGroup || line.TaxCode,
          BaseType: line.BaseType,
          BaseEntry: line.BaseEntry,
          BaseLine: line.BaseLine,
          Comments: line.Comments,
          LineStatus: line.LineStatus,
          IsClosed:
            line.IsClosed ||
            (line.LineStatus === "bost_Close" ? "tYES" : "tNO"),
          RemainingOpenQuantity: line.RemainingOpenQuantity,

          Freight1Type:
            line.DocumentLineAdditionalExpenses?.[0]?.ExpenseCode?.toString() ||
            "",
          Freight1LCAmount: parseSafe(
            line.DocumentLineAdditionalExpenses?.[0]?.LineTotal,
          ),
          Freight1TaxGroup:
            line.DocumentLineAdditionalExpenses?.[0]?.TaxCode ||
            line.DocumentLineAdditionalExpenses?.[0]?.VatGroup ||
            "",

          Freight2Type:
            line.DocumentLineAdditionalExpenses?.[1]?.ExpenseCode?.toString() ||
            "",
          Freight2LCAmount: parseSafe(
            line.DocumentLineAdditionalExpenses?.[1]?.LineTotal,
          ),
          Freight2TaxGroup:
            line.DocumentLineAdditionalExpenses?.[1]?.TaxCode ||
            line.DocumentLineAdditionalExpenses?.[1]?.VatGroup ||
            "",

          Freight3Type:
            line.DocumentLineAdditionalExpenses?.[2]?.ExpenseCode?.toString() ||
            "",
          Freight3LCAmount: parseSafe(
            line.DocumentLineAdditionalExpenses?.[2]?.LineTotal,
          ),
          Freight3TaxGroup:
            line.DocumentLineAdditionalExpenses?.[2]?.TaxCode ||
            line.DocumentLineAdditionalExpenses?.[2]?.VatGroup ||
            "",

          // AdvanceTax: parseSafe(line.AdvanceTax), // removed - "Advance Tax" in SAP is Freight 3 renamed, not a separate field
        };
      });

      const udfValues: Record<string, any> = {};
      Object.keys(doc).forEach((key) => {
        if (key.startsWith("U_")) {
          udfValues[key] = doc[key];
        }
      });

      set({
        customer: doc.customer || {
          CardCode: doc.CardCode,
          CardName: doc.CardName,
          CardType: "cCustomer",
          Balance: 0,
          Phone1: "",
          Email: "",
          Currency: doc.DocCurrency || doc.Currency || "USD",
          DocumentStatus: "bost_Open",
        },
        lines: mappedLines,
        docDate: (doc.DocDate || doc.docDate || new Date().toISOString()).split(
          "T",
        )[0],
        docDueDate: (
          doc.DocDueDate ||
          doc.docDueDate ||
          new Date().toISOString()
        ).split("T")[0],
        taxDate: (doc.TaxDate || doc.taxDate || new Date().toISOString()).split(
          "T",
        )[0],
        comments:
          doc.Comments !== undefined && doc.Comments !== null
            ? doc.Comments
            : doc.comments !== undefined && doc.comments !== null
              ? doc.comments
              : "",
        freight: parseSafe(doc.Freight || doc.freight),
        rounding: parseSafe(doc.Rounding || doc.rounding),
        discountPercent:
          parseSafe(doc.DownPaymentPercentage) > 0
            ? parseSafe(doc.DownPaymentPercentage)
            : parseSafe(doc.DiscountPercent || doc.discountPercent),
        currency: doc.DocCurrency || doc.Currency || "USD",
        paidToDate: isCopy ? 0 : parseSafe(doc.PaidToDate),
        totalDownPayment: isCopy ? 0 : parseSafe(doc.DownPaymentAmount),
        downPaymentsToDraw: [],
        DocEntry: isCopy ? 0 : parseSafe(doc.DocEntry),
        DocNum: isCopy ? 0 : parseSafe(doc.DocNum),
        DocumentStatus: doc.DocumentStatus || doc.DocStatus || "bost_Open",
        salesPersonCode: isCopy
          ? null
          : (doc.SalesPersonCode !== undefined && doc.SalesPersonCode !== null && Number(doc.SalesPersonCode) !== -1
              ? Number(doc.SalesPersonCode)
              : null),
        lastLoadedDocType: type || null,
        documentMode: doc.DocType === "dDocument_Service" ? "service" : "items",
        DocTotal: parseSafe(doc.DocTotal || doc.docTotal),
        TaxTotal: parseSafe(doc.TaxTotal || doc.taxTotal),
        discSum: parseSafe(doc.DiscSum || doc.discSum),
        TotalBeforeDiscount: parseSafe(
          doc.TotalBeforeDiscount || doc.SumBeforeDiscount,
        ),
        additionalExpenses: (
          doc.DocumentAdditionalExpenses ||
          doc.DocumentLineAdditionalExpenses ||
          doc.additionalExpenses ||
          []
        ).map((e: any) => ({
          ExpenseCode: parseSafe(e.ExpenseCode),
          LineTotal: parseSafe(e.LineTotal),
          TaxCode: e.TaxCode || e.VatGroup || "",
          VatGroup: e.VatGroup || e.TaxCode || "",
          Remarks: e.Remarks || "",
        })),
        attachments: isCopy
          ? []
          : (doc.Attachments_Lines?.Attachments2_Lines || []).map(
              (line: any) => ({
                LineNum: line.LineNum,
                SourcePath: line.SourcePath || "",
                FileName:
                  line.FileName +
                  (line.FileExtension ? "." + line.FileExtension : ""),
                AttachmentDate: (line.AttachmentDate || "").split("T")[0],
                FreeText: line.FreeText || "",
                CopyToTarget: line.CopyToTargetDoc === "tYES",
              }),
            ),
        udfs: udfValues,
      });

      get().calculateTotals();
      resolveSerialBatchFlags(mappedLines, (patch) => {
        set((state) => ({
          lines: state.lines.map((line) =>
            patch.has(line.ItemCode)
              ? { ...line, ...patch.get(line.ItemCode) }
              : line,
          ),
        }));
      });

      const codesNeedingName: string[] = Array.from(
        new Set<string>(
          mappedLines
            .filter((l: any) => l.AccountCode && !l.AccountName)
            .map((l: any) => l.AccountCode as string),
        ),
      );
      if (codesNeedingName.length > 0) {
        Promise.all(
          codesNeedingName.map((code) =>
            getChartOfAccounts(0, code).then((res) => {
              const match = res?.value?.find((a: any) => a.Code === code);
              return match ? { code, name: match.Name } : null;
            }).catch(() => null),
          ),
        ).then((results) => {
          const nameByCode = new Map(
            results.filter(Boolean).map((r: any) => [r.code, r.name]),
          );
          if (nameByCode.size === 0) return;
          set((state) => ({
            lines: state.lines.map((line) =>
              line.AccountCode && !line.AccountName && nameByCode.has(line.AccountCode)
                ? { ...line, AccountName: nameByCode.get(line.AccountCode) }
                : line,
            ),
          }));
        });
      }
    },
    setAdditionalExpenses: (exp) => set({ additionalExpenses: exp }),

    addAttachment: (file: File) => {
      const { attachments } = get();
      const newLineNum =
        attachments.length > 0
          ? Math.max(...attachments.map((a) => a.LineNum)) + 1
          : 1;

      let sourcePath = process.env.NEXT_PUBLIC_ATTACHMENT_SOURCE_PATH || "";
      const fullPath =
        (file as any).path || (file as any).webkitRelativePath || "";

      if (fullPath) {
        const lastIndex = Math.max(
          fullPath.lastIndexOf("\\"),
          fullPath.lastIndexOf("/"),
        );
        if (lastIndex !== -1) {
          sourcePath = fullPath.substring(0, lastIndex);
        }
      }

      const newAttachment = {
        LineNum: newLineNum,
        SourcePath: sourcePath,
        FileName: file.name,
        AttachmentDate: new Date().toISOString().split("T")[0],
        FreeText: "",
        CopyToTarget: false,
        File: file,
      };
      set({ attachments: [...attachments, newAttachment] });
    },

    updateAttachment: (lineNum, updated) => {
      set((s) => ({
        attachments: s.attachments.map((a) =>
          a.LineNum === lineNum ? { ...a, ...updated } : a,
        ),
      }));
    },

    removeAttachment: (lineNum) => {
      set((s) => ({
        attachments: s.attachments.filter((a) => a.LineNum !== lineNum),
      }));
    },
  })),
);
