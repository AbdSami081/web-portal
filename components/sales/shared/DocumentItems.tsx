import { ui } from "@/lib/ui/classes";
import { useEffect, useState } from "react";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppLabel } from "@/components/Custom/AppLabel";
import { ItemSelectorDialog } from "../../../modals/ItemSelectorDialog";
import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
import { DocumentLineRow } from "./DocumentItemRow";
import { useFormContext } from "react-hook-form";
import { Item } from "@/types/sales/Item.type";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { getCustomerPrice } from "@/lib/sap/helpers/masterDataHelper";
import { DocumentType } from "@/types/master/DocumentType";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSalesDocConfig } from "./SalesDocumentLayout";
import {
  Plus,
  FileText,
  Search,
  Paperclip,
  Calculator,
  ClipboardCopy,
  ClipboardPaste,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { fetchItemsByCodesBulk } from "@/lib/sap/helpers/itemCacheHelper";
import { MAX_EXCEL_PASTE_ROWS } from "@/lib/constants/excelPaste";
import { BulkResultModal, type BulkResultRow } from "@/components/shared/BulkResultModal";
import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { useUoMStore } from "@/stores/useUoMStore";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { resolveUoMPreferModuleName } from "@/utils/inventoryUom";
import { isPostedSalesDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import { hasInvalidPrice } from "@/lib/sap/helpers/priceValidationHelper";
import { resolveBranchForWarehouse } from "@/lib/sap/helpers/branchHelper";
import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { costingCodeField, cogsCostingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";
import { ReferencedDocumentField } from "@/components/shared/ReferencedDocumentField";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";

export function DocumentItems() {
  const { watch, setValue, register } = useFormContext();

  const selectedCardCode = watch("CardCode");
  const docStatus = watch("DocStatus");

  const {
    lines,
    addLine,
    addLines,
    clearLines,
    customer,

    attachments,
    addAttachment,
    removeAttachment,
    updateAttachment,
  } = useSalesDocument();

  const [dialogOpen, setDialogOpen] = useState(false);

  const [activeTab, setActiveTab] = useState("content");

  const [fatherCardModalOpen, setFatherCardModalOpen] = useState(false);

  const documentMode = useSalesDocument(
  (state) => state.documentMode
);

const setDocumentMode = useSalesDocument(
  (state) => state.setDocumentMode
);
  const [serviceLines, setServiceLines] = useState<any[]>([]);
  const config = useSalesDocConfig();

  const isARInvoice = config.type === DocumentType.ARInvoice;
  const fieldAccess = useSalesDocument((state) => state.fieldAccess);
  const editingLayout = useUicEditContext().enabled;

  const CONFIRMED_ACCOUNTING_DOC_TYPES = [
    DocumentType.Quotation,
    DocumentType.Order,
    DocumentType.Delivery,
    DocumentType.SalesReturn,
    DocumentType.ARInvoice,
    DocumentType.CreditMemo,
    DocumentType.ARDownPaymentInvoice,
  ];

  const referenceFieldAllowed =
    editingLayout ||
    (fieldAccess.includes("ReferencedDocument") &&
      getFieldSettings(config.type, "headerFieds", "ReferencedDocument").visible !== false);
  const shouldShowAccountingTab =
    (CONFIRMED_ACCOUNTING_DOC_TYPES.includes(config.type as any) && referenceFieldAllowed) ||
    isARInvoice;

  const isTableDisabled = config.isDisabledTable(docStatus);

  const { freightsWithCharges, warehouses, loadDocumentEssentials } =
    useMasterDataStore();

  const uoms = useUoMStore((state) => state.uoms);

  const firstWhs = warehouses.length > 0 ? warehouses[0].WarehouseCode : "";

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    line?: any;
  } | null>(null);

  const [selectedLineForModal, setSelectedLineForModal] = useState<any | null>(
    null,
  );

  const [serialModalOpen, setSerialModalOpen] = useState(false);

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [excelPasteResultOpen, setExcelPasteResultOpen] = useState(false);
  const [excelPasteResultRows, setExcelPasteResultRows] = useState<BulkResultRow[]>([]);

  useEffect(() => {
    loadDocumentEssentials("O");
  }, [loadDocumentEssentials]);

 const handleOnSelectItems = (items: Item[]) => {
  if (documentMode === "service") {
    items.forEach((service: any) => {
      const accountCode =
        service.Code ||
        service.VisCode ||
        service.AccountCode ||
        service.ItemCode ||
        "";

      const accountName =
        service.Name ||
        service.AccountName ||
        service.ItemName ||
        "";

      const description =
        service.Description ||
        service.ItemDescription ||
        service.Name ||
        service.ItemName ||
        "";

      const price = Number(
        service.Price ||
        service.UnitPrice ||
        service.Amount ||
        0
      );

      const targetTaxCode =
        service.VatGroupSa ||
        service.VatGourpSa ||
        service.TaxCode ||
        defaultSalesServiceTaxCode ||
        "";

      const selectedTax = freightsWithCharges.find(
        (t) => t.Code === targetTaxCode
      );

      const taxRate = Number(
        service.TaxRate ||
        selectedTax?.Rate ||
        0
      );

      addLine({
  ItemCode: accountCode,
  AccountCode: accountCode,
  AccountName: accountName,
  Description: description,

  Quantity: 0,
  OnHand: 0,

  Price: 0,
  DiscountPercent: Number(
    service.DiscountPercent ||
    service.Discount ||
    0
  ),

  TaxCode: targetTaxCode,
  TaxRate: taxRate,
  TaxAmount: 0,
  LineTotal: 0,

  Freight1Type: "",
  Freight1LCAmount: 0,
  Freight1TaxGroup: "",

  Freight2Type: "",
  Freight2LCAmount: 0,
  Freight2TaxGroup: "",

  Freight3Type: "",
  Freight3LCAmount: 0,
  Freight3TaxGroup: "",
});
    });

    setDialogOpen(false);
    return;
  }

  items.forEach((item: Item) => {
    const price = getCustomerPrice(item.Prices || [], customer?.PriceListNum);

    const targetTaxCode =
      item.VatGourpSa ||
      item.VatGroupSa ||
      defaultSalesItemTaxCode ||
      "";

    const selectedTax = freightsWithCharges.find(
      (t) => t.Code === targetTaxCode
    );

    const taxRate = Number(selectedTax?.Rate || 0);

    const defaultWhsLine =
      item.DefaultWhse || firstWhs;

    const qtyInWhs = item.QtyInWhs || [];

    const whRecord = qtyInWhs.find(
      (w: any) =>
        (w.WarehouseCode || w.warehouseCode) ===
        defaultWhsLine
    );

    const initialOnHand = whRecord
      ? whRecord.Qty ?? whRecord.qty ?? 0
      : 0;

   const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";
console.log("UOM DEBUG", {
  ItemCode: item.ItemCode,
  SalUnitMsr: item.SalUnitMsr,
  UoM: item.UoM,
  UoMCode: item.UoMCode,
  SUoMEntry: item.SUoMEntry,
  UoMGroupEntry: item.UoMGroupEntry,
  UgpEntry: item.UgpEntry,
  UnitsOfMeasurment: item.UnitsOfMeasurment,
  uomsLoaded: uoms.length,
  uomsSample: uoms.slice(0, 3),
  RESULT_uomVal: uomVal,
});
    addLine({
      ItemCode: item.ItemCode,
      ItemName:
        item.ItemName ||
        item.ItemDescription ||
        "",

      Quantity: 1,
      OnHand: initialOnHand,
      Price: price,

      TaxCode: targetTaxCode,
      TaxRate: taxRate,

      WarehouseCode: defaultWhsLine,

      BPLid: resolveBranchForWarehouse(
        defaultWhsLine,
        warehouses
      ),

      UoMCode: uomVal,
      UgpEntry: item.UgpEntry,

      MeasureUnit:
        getUoMName(uomVal) ||
        item.MeasureUnit ||
        "",

      ManSerNum: item.ManSerNum,
      ManBtchNum: item.ManBtchNum,
      QtyInWhs: qtyInWhs,
    });
  });

  setDialogOpen(false);
};

  const pasteItemTable = async (text: string) => {
    if (!customer?.CardCode) {
      toast.error("Please select a customer first.");
      return;
    }

    let rawRows = text.trim().split(/\r?\n/).map((row) => row.split("\t"));
    if (rawRows.length > MAX_EXCEL_PASTE_ROWS) {
      toast.error(
        `Pasted ${rawRows.length} rows — only the first ${MAX_EXCEL_PASTE_ROWS} were processed. Paste the rest separately.`
      );
      rawRows = rawRows.slice(0, MAX_EXCEL_PASTE_ROWS);
    }

    const parsedRows = rawRows
      .map((cols) => ({
        itemCode: cols[0]?.trim() || "",
        quantity: Number(cols[1]?.trim()) || 1,
        pastedPrice: Number(cols[2]?.trim()) || 0,
        discountPercent: Number(cols[3]?.trim()) || 0,
        pastedWarehouse: cols[4]?.trim() || "",
      }))
      .filter((r) => r.itemCode);

    if (parsedRows.length === 0) return;

    const toastId = toast.loading(`Looking up ${parsedRows.length} item(s)...`);
    const itemsByCode = await fetchItemsByCodesBulk(
      parsedRows.map((r) => r.itemCode),
      (done, total) => toast.loading(`Looking up items... ${done}/${total}`, { id: toastId })
    );

    const newLines: typeof lines = [];
    const resultRows: BulkResultRow[] = [];

    for (const row of parsedRows) {
      const item = itemsByCode.get(row.itemCode);
      if (!item) {
        resultRows.push({ label: row.itemCode, status: "error", detail: "Item not found" });
        continue;
      }

      const price = row.pastedPrice || getCustomerPrice(item.Prices || [], customer?.PriceListNum);
      const targetTaxCode = item.VatGourpSa || item.VatGroupSa || "";
      const selectedTax = freightsWithCharges.find((t) => t.Code === targetTaxCode);
      const taxRate = Number(selectedTax?.Rate || 0);
      const defaultWhsLine = row.pastedWarehouse || item.DefaultWhse || firstWhs;
      const qtyInWhs = item.QtyInWhs || [];
      const whRecord = qtyInWhs.find(
        (w: any) => (w.WarehouseCode || w.warehouseCode) === defaultWhsLine
      );
      const initialOnHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
      const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";

      newLines.push({
        ItemCode: item.ItemCode,
        ItemName: item.ItemName || item.ItemDescription || "",
        Quantity: row.quantity,
        OnHand: initialOnHand,
        Price: price,
        DiscountPercent: row.discountPercent,
        TaxCode: targetTaxCode,
        TaxRate: taxRate,
        WarehouseCode: defaultWhsLine,
        BPLid: resolveBranchForWarehouse(defaultWhsLine, warehouses),
        UoMCode: uomVal,
        UgpEntry: item.UgpEntry,
        // Same Sales-UoM-vs-Inventory-UoM mismatch as handleOnSelectItems above.
        MeasureUnit: getUoMName(uomVal) || item.MeasureUnit || "",
        ManSerNum: item.ManSerNum,
        ManBtchNum: item.ManBtchNum,
        QtyInWhs: qtyInWhs,
      } as (typeof lines)[number]);
      resultRows.push({ label: `${item.ItemCode} — qty ${row.quantity}`, status: "success", detail: "Added" });
    }

    if (newLines.length > 0) {
      addLines(newLines);
    }

    toast.dismiss(toastId);
    setExcelPasteResultRows(resultRows);
    setExcelPasteResultOpen(true);
  };

  const handleExcelPaste = async (e: React.ClipboardEvent) => {
    if (documentMode === "service") return;

    const text = e.clipboardData.getData("text");
    if (!text || (!text.includes("\t") && !text.includes("\n"))) return;

    e.preventDefault();
    await pasteItemTable(text);
  };

  const handleCopyTable = async () => {
    const copiedLines = lines.filter((line) => line.ItemCode);
    if (copiedLines.length === 0) {
      toast.error("There are no item rows to copy.");
      return;
    }

    const text = copiedLines
      .map((line) =>
        [
          line.ItemCode,
          line.Quantity ?? "",
          line.Price ?? "",
          line.DiscountPercent ?? "",
          line.WarehouseCode ?? "",
        ].join("\t"),
      )
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${copiedLines.length} item row(s) copied.`);
    } catch {
      toast.error("Could not copy the table. Check your browser clipboard permissions.");
    }
  };

  const handlePasteTable = async () => {
    if (documentMode === "service") return;

    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      toast.error("Could not read the clipboard. Check your browser clipboard permissions.");
      return;
    }

    if (!text.trim()) {
      toast.error("The clipboard is empty.");
      return;
    }

    await pasteItemTable(text);
  };

  const handleRowContextMenu = (e: React.MouseEvent, line: any) => {
    e.preventDefault();

    const isSerialBatchDocument = [
      DocumentType.Delivery,
      DocumentType.ARInvoice,
      DocumentType.SalesReturn,
      DocumentType.Return,
      DocumentType.CreditMemo,
      DocumentType.ARCreditMemo,
    ].includes(config.type);

    if (!isSerialBatchDocument) return;

    const isSerial =
      String(line.ManSerNum).toLowerCase() === "y" ||
      String(line.ManSerNum).toLowerCase() === "tyes";

    const isBatch =
      String(line.ManBtchNum).toLowerCase() === "y" ||
      String(line.ManBtchNum).toLowerCase() === "tyes";

    const isSerialBatchItem = isSerial || isBatch;

    if (!isSerialBatchItem) return;

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      line,
    });
  };

  const { multiBranchEnabled, SHandleWT, loaded: approvalSettingsLoaded, defaultSalesItemTaxCode, defaultSalesServiceTaxCode } = useApprovalSettings();
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const wtaxRowCount = useWithholdingTaxStore((s) => s.rows.length);
  // Once a document's own WithholdingTaxDataCollection has been hydrated into rows,
  // keep the UI showing them regardless of the BP-liability fetch's timing - a document
  // that already carries saved WTax data should never have it silently hidden.
  const isWTaxUiEnabled =
    (approvalSettingsLoaded && SHandleWT !== "tNO" && bpSubjectToWithholdingTax === "boYES") ||
    wtaxRowCount > 0;
  const activeDimensions = useActiveDimensions();
  const dimensionLabels = useDimensionLabels();
  const columns = [
    {
      key: "serial",
      title: "S#",
      width: 48,
    },

    {
      key: "actions",
      title: "Actions",
      width: 80,
    },

    {
      key: "ItemCode",
      title: "Item Code",
      width: 180,
    },

    {
      key: "ItemName",
      title: "Item Description",
      width: 300,
    },

    {
      key: "Quantity",
      title: "Qty",
      width: 100,
    },
    {
      key: "OnHand",
      title: "Qty In Whs",
      width: 100,
    },
    {
      key: "RemainingOpenQuantity",
      title: "Open Qty",
      width: 100,
    },
    {
      key: "Price",
      title: "Unit Price",
      width: 120,
    },
    {
      key: "OpenAmount",
      title: "Open Amount",
      width: 150,
    },

    {
      key: "DiscountPercent",
      title: "Disc %",
      width: 120,
    },

    {
      key: "TaxCode",
      title: "Tax Code",
      width: 140,
    },

    {
      key: "TaxAmount",
      title: "Tax Amount (LC)",
      width: 180,
    },

    {
      key: "WarehouseCode",
      title: "Whs",
      width: 120,
    },

    {
      key: "BPLid",
      title: "Branch",
      width: 90,
    },

    {
      key: "UoMCode",
      title: "UoM Code",
      width: 120,
    },

    {
      key: "UoMName",
      title: "UoM Name",
      width: 150,
    },

    {
      key: "LineTotal",
      title: "Line Total",
      width: 180,
    },

    {
      key: "FreeText",
      title: "Free Text",
      width: 220,
    },

    {
      key: "Project",
      title: "Project",
      width: 140,
    },

    {
      key: "Freight1Type",
      title: "Freight 1 Type",
      width: 180,
    },

    {
      key: "Freight1LCAmount",
      title: "Freight 1 (LC)",
      width: 180,
    },

    {
      key: "Freight2Type",
      title: "Freight 2 Type",
      width: 180,
    },

    {
      key: "Freight2LCAmount",
      title: "Freight 2 (LC)",
      width: 180,
    },

    {
      key: "Freight2TaxGroup",
      title: "Freight 2 Tax Group",
      width: 160,
    },

    {
      key: "Freight3Type",
      title: "Advance Tax Type",
      width: 180,
    },

    {
      key: "Freight3LCAmount",
      title: "Advance Tax (LC)",
      width: 180,
    },

    {
      key: "Freight3TaxGroup",
      title: "Advance Tax Group",
      width: 160,
    },
    // { key: "AdvanceTax", title: "Advance Tax", width: 160 }, // removed - "Advance Tax" in SAP is Freight 3 renamed, not a separate field
    ...activeDimensions.flatMap((n) => [
      { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
      { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
    ]),
    { key: "WTLiable", title: "WTax Liable", width: 100 },
  ].filter((col) => {
    if (col.key === "serial" || col.key === "actions") return true;
    if (col.key === "WTLiable") return isWTaxUiEnabled;
    if (col.key === "BPLid" && !multiBranchEnabled) return false;
    return fieldAccess.includes(col.key) && getFieldSettings(config.type, "linesFieds", col.key).visible !== false;
  });

  const serviceColumns = [
    {
      key: "serial",
      title: "S#",
      width: 48,
    },
    {
      key: "actions",
      title: "Actions",
      width: 80,
    },
    {
      key: "AccountCode",
      title: "G/L Account",
      width: 200,
    },
    {
      key: "AccountName",
      title: "G/L Account Name",
      width: 200,
    },

    {
      key: "Description",
      title: "Description",
      width: 300,
    },
 {
      key: "DiscountPercent",
      title: "Disc %",
      width: 120,
    },

    {
      key: "TaxCode",
      title: "Tax Code",
      width: 140,
    },
     {
      key: "LineTotal",
      title: "Line Total",
      width: 180,
    },
    {
      key: "OpenAmount",
      title: "Open Amount",
      width: 150,
    },
    {
      key: "TaxAmount",
      title: "Tax Amount (LC)",
      width: 180,
    },

    {
      key: "Project",
      title: "Project",
      width: 140,
    },

  {
      key: "Freight1Type",
      title: "Freight 1 Type",
      width: 180,
    },

    {
      key: "Freight1LCAmount",
      title: "Freight 1 (LC)",
      width: 180,
    },

    {
      key: "Freight2Type",
      title: "Freight 2 Type",
      width: 180,
    },

    {
      key: "Freight2LCAmount",
      title: "Freight 2 (LC)",
      width: 180,
    },

    {
      key: "Freight2TaxGroup",
      title: "Freight 2 Tax Group",
      width: 160,
    },

    {
      key: "Freight3Type",
      title: "Advance Tax Type",
      width: 180,
    },

    {
      key: "Freight3LCAmount",
      title: "Advance Tax (LC)",
      width: 180,
    },

    {
      key: "Freight3TaxGroup",
      title: "Advance Tax Group",
      width: 160,
    },
    // { key: "AdvanceTax", title: "Advance Tax", width: 160 }, // removed - "Advance Tax" in SAP is Freight 3 renamed, not a separate field
    ...activeDimensions.flatMap((n) => [
      { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
      { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
    ]),
    { key: "WTLiable", title: "WTax Liable", width: 100 },
  ].filter((col) => {
  if (col.key === "serial" || col.key === "actions") return true;
  if (col.key === "WTLiable") return isWTaxUiEnabled;

  return (
    fieldAccess.includes(col.key) &&
    getFieldSettings(
      config.type,
      "linesFieds",
      col.key
    ).visible !== false
  );
});
  const lineUdfs = useLineUDFs(config.type);
  const columnsWithUdf = [...columns, ...lineUdfColumns(lineUdfs, fieldAccess)];
  const serviceColumnsWithUdf = [
    ...serviceColumns,
    ...lineUdfColumns(lineUdfs, fieldAccess),
  ];
  const isFinancialDoc = isPostedSalesDocType(config.type);

  const docEntry = watch("DocEntry");
  const isEditMode = Boolean(docEntry && Number(docEntry) > 0);
  const isLineUpdateBlocked = isFinancialDoc && isEditMode;

  return (
    <div className="grid w-full min-w-0 relative pt-2 overflow-visible">
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full min-w-0 gap-0 overflow-visible"
      >
        <TabsList className={ui.tabList}>
          <TabsTrigger value="content" className={ui.tab}>
            <FileText className="h-3.5 w-3.5" />
            Contents
          </TabsTrigger>

          <TabsTrigger value="attachments" className={ui.tab}>
            <Paperclip className="h-3.5 w-3.5" />
            Attachments
            {attachments.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 text-[10px] bg-blue-500 text-white rounded-full font-bold">
                {attachments.length}
              </span>
            )}
          </TabsTrigger>

          {shouldShowAccountingTab && (
            <TabsTrigger value="accounting" className={ui.tab}>
              <Calculator className="h-3.5 w-3.5" />
              Accounting
            </TabsTrigger>
          )}
        </TabsList>

        <div className={ui.card}>
        <div className="flex items-center gap-3 justify-between">
          <div>
          <AppLabel className="w-16 shrink-0">Type</AppLabel>

          <Select
            value={documentMode || "items"}
            disabled={isEditMode}
            onValueChange={(value) => {
              const nextMode = value as "items" | "service";
              if (nextMode !== documentMode && lines.length > 0) {
                clearLines();
              }
              setDocumentMode(nextMode);
            }}
          >
            <SelectTrigger className="w-48 h-9">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="items">Items</SelectItem>

              {/* <SelectItem value="service">Service</SelectItem> */}
              {/* SAP's Return Request (ORRR) object rejects a Service-type document
                  ("Invalid value [ORRR.DocType]" confirmed live) - hide the option
                  here instead of letting users pick a combination that SAP will
                  reject on submit. Payload is also force-set to Items as a backstop
                  in lib/sap/helpers/salesPayloadHelper.ts. */}
              {config.type !== DocumentType.ReturnRequest && (
                <SelectItem value="service">Service</SelectItem>
              )}
            </SelectContent>
          </Select>
          </div>

<div className="">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      className="bg-white"
                      aria-label="Table actions"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={lines.length === 0}
                      onSelect={handleCopyTable}
                    >
                      <ClipboardCopy />
                      Copy Table
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={isLineUpdateBlocked || isTableDisabled}
                      onSelect={handlePasteTable}
                    >
                      <ClipboardPaste />
                      Paste Table
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>



        </div>
        <TabsContent
          value="content"
          className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-5 min-w-0"
        >
          {documentMode !== "service" ? (
            <div className="relative min-w-0 overflow-visible">
              <div className="absolute -top-5 left-3 z-50 flex items-center gap-2">
                {!isLineUpdateBlocked && !isTableDisabled && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                          onClick={() => {
                            if (!selectedCardCode) {
                              const field =
                                document.getElementById("card-code-field");

                              if (field) {
                                field.classList.add("animate-glow-red-blink");

                                setTimeout(() => {
                                  field.classList.remove(
                                    "animate-glow-red-blink",
                                  );
                                }, 3000);
                              }

                              return;
                            }

                            setDialogOpen(true);
                          }}
                          className={ui.addButton}
                        >
                          <Plus className="h-5 w-5 stroke-[2.5px]" />
                        </Button>
                      </TooltipTrigger>

                      <TooltipContent
                        side="right"
                        className="bg-gray-900 text-white border-gray-700 font-semibold animate-in fade-in-0 zoom-in-95 duration-300"
                      >
                        Add Item
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>

{/* copy paste wala kam start */}

              {/* <div className="absolute -top-5 right-3 z-50 flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      className="bg-white"
                      aria-label="Table actions"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={lines.length === 0}
                      onSelect={handleCopyTable}
                    >
                      <ClipboardCopy />
                      Copy Table
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={isLineUpdateBlocked || isTableDisabled}
                      onSelect={handlePasteTable}
                    >
                      <ClipboardPaste />
                      Paste Table
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div> */}

              {/* copy paste wala kam end */}

              <div className={`${ui.tableShell}`} onPaste={handleExcelPaste}>
                <div
                  className={`w-full min-w-0 ${
                    isTableDisabled ? "opacity-80" : ""
                  }`}
                >
                  <ResizableTable
                    columns={columnsWithUdf}
                    data={lines}
                    emptyMessage="No items added yet."
                    onRowContextMenu={(e, line) =>
                      handleRowContextMenu(e, line)
                    }
                    renderRow={(line, idx) => (
                      <DocumentLineRow index={idx} line={line}   documentMode={documentMode}
/>
                    )}
                    rowClassName={(line) =>
                      hasInvalidPrice(line)
                        ? "bg-blue-50 hover:bg-blue-100"
                        : ""
                    }
                  />

                  {contextMenu && (
                    <div
                      className="fixed z-50 bg-white border border-neutral-200/80 shadow-lg rounded-lg w-72 p-1"
                      style={{
                        top: contextMenu.y,
                        left: contextMenu.x,
                      }}
                      onMouseLeave={() => setContextMenu(null)}
                    >
                      <button
                        className="cursor-pointer w-full text-left px-3 py-2 hover:bg-neutral-100 rounded text-sm font-semibold flex items-center gap-2 text-neutral-800"
                        onClick={() => {
                          const isBatch =
                            String(
                              contextMenu.line.ManBtchNum,
                            ).toLowerCase() === "y" ||
                            String(
                              contextMenu.line.ManBtchNum,
                            ).toLowerCase() === "tyes";

                          setSelectedLineForModal(contextMenu.line);

                          if (isBatch) {
                            setBatchModalOpen(true);
                          } else {
                            setSerialModalOpen(true);
                          }

                          setContextMenu(null);
                        }}
                      >
                        <FileText className="h-4 w-4" />

                        <span>
                          {String(contextMenu.line.ManBtchNum).toLowerCase() ===
                            "y" ||
                          String(contextMenu.line.ManBtchNum).toLowerCase() ===
                            "tyes"
                            ? "Batch Number Transactions Report"
                            : "Serial Number Transactions Report"}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative min-w-0 overflow-visible">
              {!isLineUpdateBlocked && !isTableDisabled && (
                <div className="absolute -top-5 left-3 z-50">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                        onClick={() => {
  if (!selectedCardCode) {
    const field = document.getElementById("card-code-field");

    if (field) {
      field.classList.add("animate-glow-red-blink");

      setTimeout(() => {
        field.classList.remove("animate-glow-red-blink");
      }, 3000);
    }

    return;
  }

  if (documentMode === "service") {
    addLine({
      ItemCode: "",
      AccountCode: "",
      AccountName: "",
      ItemName: "",
      Description: "",
      OnHand: 0,
      Quantity: 1,
      UnitPrice: 0,
      DiscountPercent: 0,
      TaxCode: defaultSalesServiceTaxCode || "",
      TaxRate: 0,
      TaxTotal: 0,
      TaxAmount: 0,
      LineTotal: 0,
      PriceAfterVAT: 0,
      GrossTotal: 0,
      CostingCode: "",
      CostingCode2: "",
      CostingCode3: "",
      CostingCode4: "",
      CostingCode5: "",
      ProjectCode: "",
      TaxOnly: false,
      Price: 0,
    });

    return;
  }

  setDialogOpen(true);
}}
                          className={ui.addButton}
                        >
                          <Plus className="h-5 w-5 stroke-[2.5px]" />
                        </Button>
                      </TooltipTrigger>

                      <TooltipContent
                        side="right"
                        className="bg-gray-900 text-white border-gray-700 font-semibold animate-in fade-in-0 zoom-in-95 duration-300"
                      >
                        Add Service
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )}

              <div className={`${ui.tableShell}`}>
                <div
                  className={`w-full min-w-0 ${
                    isTableDisabled ? "opacity-80" : ""
                  }`}
                >
                  <ResizableTable
                    columns={serviceColumnsWithUdf}
                    data={lines}
                    emptyMessage="No services added yet."
                    renderRow={(line, idx) => (
                      <DocumentLineRow index={idx} line={line}   documentMode={documentMode} />
                    )}
                  />

                  {contextMenu && (
                    <div
                      className="fixed z-50 bg-white border border-neutral-200/80 shadow-lg rounded-lg w-72 p-1"
                      style={{
                        top: contextMenu.y,
                        left: contextMenu.x,
                      }}
                      onMouseLeave={() => setContextMenu(null)}
                    >
                      <button
                        className="cursor-pointer w-full text-left px-3 py-2 hover:bg-neutral-100 rounded text-sm font-semibold flex items-center gap-2 text-neutral-800"
                        onClick={() => {
                          const isBatch =
                            String(
                              contextMenu.line.ManBtchNum,
                            ).toLowerCase() === "y" ||
                            String(
                              contextMenu.line.ManBtchNum,
                            ).toLowerCase() === "tyes";

                          setSelectedLineForModal(contextMenu.line);

                          if (isBatch) {
                            setBatchModalOpen(true);
                          } else {
                            setSerialModalOpen(true);
                          }

                          setContextMenu(null);
                        }}
                      >
                        <FileText className="h-4 w-4" />

                        <span>
                          {String(contextMenu.line.ManBtchNum).toLowerCase() ===
                            "y" ||
                          String(contextMenu.line.ManBtchNum).toLowerCase() ===
                            "tyes"
                            ? "Batch Number Transactions Report"
                            : "Serial Number Transactions Report"}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="attachments" className="overflow-hidden mt-0">
          <AttachmentsTab
            attachments={attachments}
            addAttachment={addAttachment}
            removeAttachment={removeAttachment}
            updateAttachment={updateAttachment}
            isTableDisabled={isTableDisabled}
          />
        </TabsContent>

        {shouldShowAccountingTab && (
          <TabsContent
            value="accounting"
            className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 space-y-6"
          >
            <ReferencedDocumentField
              docType={config.type}
              disabled={isTableDisabled}
              fieldAccess={fieldAccess}
            />

            {isARInvoice && (
              <div className="w-full space-y-4 border rounded p-4">
                <div className="flex items-center gap-3">
                  <AppLabel className="w-40 shrink-0">
                    Consolidation Type
                  </AppLabel>
                  <Select
                    value={watch("FatherType") || ""}
                    onValueChange={(val) =>
                      setValue("FatherType", val, { shouldDirty: true })
                    }
                    disabled={isEditMode}
                  >
                    <SelectTrigger className="w-64" data-fms-field="FatherType">
                      <SelectValue placeholder="Select consolidation type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cPayments_sum">
                        Payments Consolidation
                      </SelectItem>
                      <SelectItem value="cDelivery_sum">
                      Delivery Consolidation
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-3">
                <AppLabel className="w-40 shrink-0">Father Card</AppLabel>
                <div
                  className="flex items-center gap-1 w-64"
                  data-fms-field="FatherCard"
                >
                  <Input
                    {...register("FatherCard")}
                    disabled
                    className="h-8"
                    placeholder="Select a business partner"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    disabled={isEditMode}
                    onClick={() => setFatherCardModalOpen(true)}
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              </div>
            )}
          </TabsContent>
        )}
        </div>
      </Tabs>

      <BusinessPartnerSelectorDialog
        open={fatherCardModalOpen}
        onClose={() => setFatherCardModalOpen(false)}
        onSelect={(bp: BusinessPartner) => {
          setValue("FatherCard", bp.CardCode, { shouldDirty: true });
          setFatherCardModalOpen(false);
        }}
        cardType="C"
      />

      <ItemSelectorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSelectItems={handleOnSelectItems}
        itemUsage="sales"
        type={documentMode === "service" ? "service" : "item"}

      />
      <BulkResultModal
        open={excelPasteResultOpen}
        onClose={() => setExcelPasteResultOpen(false)}
        title="Excel Paste Results"
        rows={excelPasteResultRows}
      />

      {selectedLineForModal && (
        <SerialNumberSelectionDialog
          open={serialModalOpen}
          onClose={() => {
            setSerialModalOpen(false);

            setSelectedLineForModal(null);
          }}
          onConfirm={(selections) => {
            const state = useSalesDocument.getState();

            if (selections.serials) {
              Object.entries(selections.serials).forEach(
                ([itemCode, serials]) => {
                  state.setLineSerials(itemCode, serials);
                },
              );

              toast.success("Serial numbers allocated successfully");
            }
          }}
          lines={lines}
          initialItemCode={selectedLineForModal.ItemCode}
        />
      )}

      {selectedLineForModal && (
        <BatchNumberSelectionDialog
          open={batchModalOpen}
          onClose={() => {
            setBatchModalOpen(false);

            setSelectedLineForModal(null);
          }}
          onConfirm={(selections) => {
            const state = useSalesDocument.getState();

            if (selections.batches) {
              Object.entries(selections.batches).forEach(
                ([itemCode, batches]) => {
                  state.setLineBatches(itemCode, batches);
                },
              );

              toast.success("Batch numbers allocated successfully");
            }
          }}
          lines={lines}
          initialItemCode={selectedLineForModal.ItemCode}
        />
      )}
    </div>
  );
}
