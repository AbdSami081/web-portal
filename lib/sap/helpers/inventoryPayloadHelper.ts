import { InventoryDocumentLine } from "@/types/inventory/inventory.type";
import { InventoryTransferLine } from "@/api+/sap/inventory/inventoryService";
import { withDefaultBPLId } from "./documentPayloadHelper";
import { withDocumentReferences } from "@/stores/useReferencedDocuments";
import { pickLineUdfs } from "./lineUdfHelper";
import { sanitizeItemCode } from "./sanitizeItemCode";
import { useUoMStore } from "@/stores/useUoMStore";
import { resolveUoMEntryByCode } from "@/utils/inventoryUom";
import { applyDistributionFields } from "./distributionHelper";

interface BuildInventoryPayloadOptions {
  data: any;
  lines: InventoryDocumentLine[];
  docEntry?: number;
  lastLoadedDocType?: number | null;
  fromWarehouse?: string;
  toWarehouse?: string;
  salesPersonCode?: number | null;
}

function getValidLines(lines: InventoryDocumentLine[]) {
  return (lines || []).filter(
    (line) => line.ItemCode && String(line.ItemCode).trim() !== ""
  );
}

function attachBaseFields(
  baseFields: Record<string, any>,
  line: InventoryDocumentLine
) {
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
  }
  return baseFields;
}

function withBaseLineNumber<T extends object>(entries: T[] | undefined, lineIndex: number): T[] | undefined {
  if (!entries || entries.length === 0) return undefined;
  return entries.map((entry) => ({ ...entry, BaseLineNumber: lineIndex }));
}

function buildDocumentLines(
  lines: InventoryDocumentLine[],
  fromWarehouse?: string,
  toWarehouse?: string,
  isPatch: boolean = false
): InventoryTransferLine[] {
  const uoms = useUoMStore.getState().uoms;
  return getValidLines(lines).map((line, index) => {
    const baseFields: Record<string, any> = {
      ItemCode: sanitizeItemCode(line.ItemCode),
      Quantity: Number(line.Quantity) || 0,
      WarehouseCode: line.WhsCode || toWarehouse || "",
      FromWarehouseCode: line.FromWhsCode || fromWarehouse || "",
    };

    if (line.ItemCost !== undefined && Number(line.ItemCost) > 0) {
      baseFields.UnitPrice = Number(line.ItemCost);
    }

    if (line.UoMCode && String(line.UoMCode).trim() !== "") {
      baseFields.UoMCode = line.UoMCode;
      baseFields.UoMEntry = resolveUoMEntryByCode(line.UoMCode, uoms);
    }

    if (line.Project) baseFields.ProjectCode = line.Project;
    // Bin Location: frontend-only field (see InvDocumentItemRow), but it must still be
    // sent so a draft (and the created document) round-trips it back on reload instead
    // of losing it - same fields the direct/simple form captures must survive the
    // draft-link flow too.
    if (line.FromBinLoc) baseFields.FromBinLoc = line.FromBinLoc;

    if (isPatch) {
      // Existing lines carry their SAP LineNum - the backend sends
      // B1S-ReplaceCollectionsOnPatch so omitted lines get deleted.
      // New lines must NOT carry LineNum ("-1" is rejected by SAP).
      if (line.LineNum !== undefined && line.LineNum !== null && Number(line.LineNum) >= 0) {
        baseFields.LineNum = Number(line.LineNum);
      }
    } else {
      attachBaseFields(baseFields, line);
    }

    const serialNumbers = withBaseLineNumber(line.SerialNumbers, index);
    if (serialNumbers) baseFields.SerialNumbers = serialNumbers;
    const batchNumbers = withBaseLineNumber(line.BatchNumbers, index);
    if (batchNumbers) baseFields.BatchNumbers = batchNumbers;

    Object.assign(baseFields, pickLineUdfs(line));

    return baseFields as InventoryTransferLine;
  });
}

export function buildInventoryTransferRequestPayload({
  data,
  lines,
  fromWarehouse,
  toWarehouse,
  salesPersonCode,
}: BuildInventoryPayloadOptions) {
  return withDocumentReferences({
    ...pickLineUdfs(data),
    CardCode: data.CardCode || "",
    NumAtCard: data.NumAtCard || "",
    FromWarehouse: fromWarehouse || "",
    ToWarehouse: toWarehouse || "",
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
    ...(data.Series != null && Number(data.Series) > 0 && { Series: Number(data.Series) }),
    StockTransferLines: buildDocumentLines(lines, fromWarehouse, toWarehouse, false),
  });
}

export function buildInventoryTransferRequestPatchPayload({
  data,
  lines,
  fromWarehouse,
  toWarehouse,
  salesPersonCode,
}: Pick<BuildInventoryPayloadOptions, "data" | "lines" | "fromWarehouse" | "toWarehouse" | "salesPersonCode">) {
  return {
    ...pickLineUdfs(data),
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
    StockTransferLines: buildDocumentLines(lines, fromWarehouse, toWarehouse, true),
  };
}

export function buildInventoryTransferPayload({
  data,
  lines,
  fromWarehouse,
  toWarehouse,
  salesPersonCode,
}: BuildInventoryPayloadOptions) {
  return withDocumentReferences({
    ...pickLineUdfs(data),
    CardCode: data.CardCode || "",
    NumAtCard: data.NumAtCard || "",
    FromWarehouse: fromWarehouse || "",
    ToWarehouse: toWarehouse || "",
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
    ...(data.Series != null && Number(data.Series) > 0 && { Series: Number(data.Series) }),
    StockTransferLines: buildDocumentLines(lines, fromWarehouse, toWarehouse, false),
  });
}

export function buildInventoryTransferPatchPayload({
  data,
  salesPersonCode,
}: Pick<BuildInventoryPayloadOptions, "data" | "lines" | "fromWarehouse" | "toWarehouse" | "salesPersonCode">) {
  // Inventory Transfer posts real stock movement on Add; SAP rejects a resent (even
  // unchanged) line Quantity on an already-added document with "Incorrect 'Qty
  // (Inventory UoM)' in line ..." (confirmed live on Delivery, same underlying SAP
  // rule). Omitting StockTransferLines leaves existing lines untouched — only header
  // remarks are safe to patch once this document is posted.
  return {
    ...pickLineUdfs(data),
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
    ...(salesPersonCode !== undefined && salesPersonCode !== null && { SalesPersonCode: salesPersonCode }),
  };
}

interface BuildGoodIssuePayloadOptions {
  data: any;
  lines: InventoryDocumentLine[];
}

function buildGoodIssueLines(
  lines: InventoryDocumentLine[],
  isPatch: boolean = false
): InventoryTransferLine[] {
  const uoms = useUoMStore.getState().uoms;
  return getValidLines(lines).map((line, index) => {
    const baseFields: Record<string, any> = {
      ItemCode: sanitizeItemCode(line.ItemCode),
      Quantity: Number(line.Quantity) || 0,
      // Good Issue uses a single line-level warehouse only (no From/To).
      WarehouseCode: line.WhsCode || "",
    };

    if (line.ItemCost !== undefined && Number(line.ItemCost) > 0) {
      baseFields.UnitPrice = Number(line.ItemCost);
    }

    if (line.UoMCode && String(line.UoMCode).trim() !== "") {
      baseFields.UoMCode = line.UoMCode;
      baseFields.UoMEntry = resolveUoMEntryByCode(line.UoMCode, uoms);
    }

    if (line.Project) baseFields.ProjectCode = line.Project;
    if (line.AccountCode) {
      baseFields.AccountCode = line.AccountCode;
      baseFields.AccountName = line.AccountName || "";
    }
    applyDistributionFields(line, baseFields);
    // Bin Location: frontend-only field (see InvDocumentItemRow), but it must still be
    // sent so a draft (and the created document) round-trips it back on reload instead
    // of losing it - same fields the direct/simple form captures must survive the
    // draft-link flow too.
    if (line.FromBinLoc) baseFields.FromBinLoc = line.FromBinLoc;

    if (isPatch) {
      if (line.LineNum !== undefined && line.LineNum !== null && Number(line.LineNum) >= 0) {
        baseFields.LineNum = Number(line.LineNum);
      }
    } else {
      attachBaseFields(baseFields, line);
    }

    const serialNumbers = withBaseLineNumber(line.SerialNumbers, index);
    if (serialNumbers) baseFields.SerialNumbers = serialNumbers;
    const batchNumbers = withBaseLineNumber(line.BatchNumbers, index);
    if (batchNumbers) baseFields.BatchNumbers = batchNumbers;

    Object.assign(baseFields, pickLineUdfs(line));

    return baseFields as InventoryTransferLine;
  });
}

export function buildGoodIssuePayload({
  data,
  lines,
}: BuildGoodIssuePayloadOptions) {
  return withDefaultBPLId({
    ...pickLineUdfs(data),
    ...(data.PriceList !== undefined &&
      data.PriceList !== null &&
      data.PriceList !== "" && { PriceList: Number(data.PriceList) }),
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
    ...(data.Series != null && Number(data.Series) > 0 && { Series: Number(data.Series) }),
    DocumentLines: buildGoodIssueLines(lines, false),
  }, data.BPL_IDAssignedToInvoice);
}

export function buildGoodIssuePatchPayload({
  data,
}: BuildGoodIssuePayloadOptions) {
  // Same reasoning as buildInventoryTransferPatchPayload: Good Issue posts real stock
  // movement on Add, so line Quantity is locked post-add. Omit DocumentLines entirely.
  return {
    ...pickLineUdfs(data),
    ...(data.PriceList !== undefined &&
      data.PriceList !== null &&
      data.PriceList !== "" && { PriceList: Number(data.PriceList) }),
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
  };
}

export function buildGoodReceiptPayload({
  data,
  lines,
}: BuildGoodIssuePayloadOptions) {
  return buildGoodIssuePayload({ data, lines });
}

export function buildGoodReceiptPatchPayload({
  data,
}: BuildGoodIssuePayloadOptions) {
  // Posted Goods Receipts already move stock; leave their item collection unchanged.
  return {
    ...pickLineUdfs(data),
    ...(data.PriceList !== undefined &&
      data.PriceList !== null &&
      data.PriceList !== "" && { PriceList: Number(data.PriceList) }),
    Comments: data.Comments || "",
    JournalMemo: data.JournalMemo || "",
  };
}
