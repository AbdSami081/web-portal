import { ui } from "@/lib/ui/classes";
import { useState, useEffect, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useFormContext } from "react-hook-form";
import { Item } from "@/types/sales/Item.type";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
import { InvDocumentLineRow } from "./InvDocumentItemRow";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { Plus, FileText } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { ReferencedDocumentField } from "@/components/shared/ReferencedDocumentField";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { isReferencedDocumentPage } from "@/lib/config/referencedDocuments";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { resolveUoMPreferModuleName } from "@/utils/inventoryUom";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { useUoMStore } from "@/stores/useUoMStore";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { useInvDocConfig } from "./InvDocumentLayout";
import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
import { DocumentType } from "@/types/master/DocumentType";
import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
import { toast } from "sonner";
import { linesNeedBatchAllocation } from "@/lib/sap/helpers/serialBatchHelper";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import {
  fetchItemsByCodesBulk,
  expandChildItemCodes,
} from "@/lib/sap/helpers/itemCacheHelper";
import { MAX_EXCEL_PASTE_ROWS } from "@/lib/constants/excelPaste";
import { costingCodeField, cogsCostingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";

export function InvDocumentItems() {
  const pathname = usePathname();
  const showReferencedDocument = isReferencedDocumentPage(pathname);
  const editingLayout = useUicEditContext().enabled;
  const { watch } = useFormContext();
  const {
    lines, addLine, addLines, warehouses, fromWarehouse, toWarehouse, attachments, addAttachment, removeAttachment, updateAttachment,
    serialModalOpen, setSerialModalOpen, batchModalOpen, setBatchModalOpen, selectedLineForModal, setSelectedLineForModal,
    fieldAccess,
  } = useInventoryDocument();
  const showReferenceField = showReferencedDocument && (editingLayout || fieldAccess.includes("ReferencedDocument"));
  const config = useInvDocConfig();
  const isGoodIssue = config.type === DocumentType.GoodIssue;
  const isGoodReceipt = config.type === DocumentType.GoodsReceipt;
  const isTransferRequest = config.type === DocumentType.InvTransferReq;
  const { multiBranchEnabled } = useApprovalSettings();
  const uoms = useUoMStore((state) => state.uoms);
  const loadUoMGroups = useUoMStore((state) => state.loadUoMGroups);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("content");

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    line: any;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    loadUoMGroups();
  }, [loadUoMGroups]);

  const handleRowContextMenu = (e: React.MouseEvent, line: any) => {
    e.preventDefault();
    const isSerial = String(line.ManSerNum).toLowerCase() === "y" || String(line.ManSerNum).toLowerCase() === "tyes";
    const isBatch = String(line.ManBtchNum).toLowerCase() === "y" || String(line.ManBtchNum).toLowerCase() === "tyes";
    if (!isSerial && !isBatch) return;

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      line,
    });
  };

  const docStatus = watch("DocStatus") || "bost_Open";
  const isClosed = docStatus === "bost_Close";
  // Posted inventory documents move real stock, so hide the add button once loaded.
  // Inventory Transfer Request is a pre-posting document (never touches stock) and shares
  // this component too, so it must stay fully editable.
  const isLineLockedDocType =
    config.type === DocumentType.InvTransfer ||
    config.type === DocumentType.GoodIssue ||
    config.type === DocumentType.GoodsReceipt;
  const docEntry = watch("DocEntry");
  const isEditMode = isLineLockedDocType && Boolean(docEntry && Number(docEntry) > 0);

  // Good Issue only, deliberately not routed through Field Access (always visible,
  // no admin toggle) - matches how WTLiable/BPLid bypass the fieldAccess gate below.
  const activeDimensions = useActiveDimensions();
  const dimensionLabels = useDimensionLabels();
  const distributionFieldKeys = useMemo(
    () => activeDimensions.flatMap((n) => [costingCodeField(n), cogsCostingCodeField(n)]),
    [activeDimensions]
  );

  const columns = (isGoodIssue
    ? [
        { key: "serial",    title: "S#",          width: 48  },
        { key: "actions",   title: "Actions",     width: 80  },
        { key: "ItemCode",  title: "Item",        width: 180 },
        { key: "Dscription",title: "Description", width: 300 },
        { key: "WhsCode",   title: "Warehouse",   width: 180 },
        { key: "FromBinLoc",title: "Bin Location",width: 140 },
        { key: "BPLid",     title: "Branch",      width: 90  },
        { key: "Quantity",  title: "Quantity",    width: 140 },
        { key: "OnHand",    title: "Qty In Whs",  width: 120 },
        { key: "UoMCode",   title: "UoM Code",    width: 140 },
        { key: "UoMName",   title: "UoM Name",    width: 140 },
        { key: "Project",   title: "Project",     width: 140 },
        { key: "AccountCode", title: "Account Code", width: 160 },
        { key: "AccountName", title: "Account Name", width: 200 },
        ...activeDimensions.flatMap((n) => [
          { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
          { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
        ]),
      ]
    : [
        { key: "serial",    title: "S#",           width: 48  },
        { key: "actions",   title: "Actions",      width: 80  },
        { key: "ItemCode",  title: "Item",         width: 180 },
        { key: "Dscription",title: "Description",  width: 300 },
        { key: "FromWhsCode",title: "From Whs",     width: 180 },
        { key: "WhsCode",   title: "To Whs",       width: 180 },
        { key: "FromBinLoc",title: "Bin Location", width: 140 },
        { key: "BPLid",     title: "Branch",       width: 90  },
        { key: "Quantity",  title: "Quantity",     width: 140 },
        { key: "OnHand",    title: "Qty In Whs",   width: 120 },
        ...(isTransferRequest ? [
          { key: "CommittedQty", title: "Committed Qty in Whs", width: 130 },
          { key: "OrderedQty", title: "Ordered Qty in Whs", width: 130 },
          { key: "OpenQty", title: "Open Qty", width: 120 },
        ] : []),
        { key: "UoMCode",   title: "UoM Code",     width: 140 },
        { key: "UoMName",   title: "UoM Name",     width: 140 },
        { key: "UoMGroupName", title: "UoM Group", width: 140 },
        { key: "Project",   title: "Project",      width: 140 },
        ...(isGoodReceipt
          ? [
              { key: "AccountCode", title: "Account Code", width: 160 },
              { key: "AccountName", title: "Account Name", width: 200 },
            ]
          : []),
      ]
  ).filter((col) => (multiBranchEnabled || col.key !== "BPLid") && (col.key === "serial" || col.key === "actions" || distributionFieldKeys.includes(col.key) || (fieldAccess.includes(col.key) && getFieldSettings(config.type, "linesFieds", col.key).visible !== false)));

  const lineUdfs = useLineUDFs(config.type);
  const columnsWithUdf = useMemo(
    () => [...columns, ...lineUdfColumns(lineUdfs, fieldAccess)],
    [isGoodIssue, isGoodReceipt, isTransferRequest, lineUdfs, multiBranchEnabled, fieldAccess, activeDimensions]
  );

  const handleOnSelectItems = (items: Item[]) => {
    const firstWhs = warehouses.length > 0 ? warehouses[0].WhsCode : "";

    items.forEach((item: Item) => {
      const price = item.Prices?.[0]?.PriceAmount || 0.0;
      const defaultWhsLine = item.DefaultWhse || firstWhs;
      // BOM child items (added by ItemSelectorDialog) carry their component
      // quantity on item.Quantity; a normally picked item has none, so it
      // falls back to 1 as before.
      const quantity = (item as any).Quantity || 1;
      const uomCode = resolveUoMPreferModuleName(
        item.CntUnitMsr,
        uoms,
        item.UoM,
        item.UoMCode,
        item.UoMGroupEntry,
        item.UnitsOfMeasurment
      )  || item.UoM || "";
      // Resolve warehouse-specific OnHand from item's QtyInWhs array
      const qtyInWhs: any[] = item.QtyInWhs || [];
      const fromWhs = fromWarehouse || defaultWhsLine;
      const whsCode = isGoodIssue ? (toWarehouse || defaultWhsLine) : (fromWarehouse || defaultWhsLine);
      const whRecord = qtyInWhs.find(
        (w: any) => (w.WarehouseCode || w.warehouseCode) === whsCode
      );
      const initialOnHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
      // Backend doesn't send per-warehouse Committed/Ordered - fall back to the
      // item's total across all warehouses so the column isn't always 0.
      const initialCommittedQty = whRecord ? (whRecord.Committed ?? whRecord.committed ?? (item as any).IsCommited ?? 0) : 0;
      const initialOrderedQty = whRecord ? (whRecord.Ordered ?? whRecord.ordered ?? (item as any).OnOrder ?? 0) : 0;
      const branchId = warehouses.find((w: any) => w.WhsCode === whsCode)?.BPLid;

      addLine({
        ItemCode: item.ItemCode,
        Dscription: item.ItemName || item.ItemDescription || "",
        ...(isGoodIssue ? {} : { FromWhsCode: fromWhs }),
        FromBinLoc: "",
        ToBinLoc: "",
        FisrtBin: "",
        WhsCode: whsCode,
        BPLid: branchId,
        Quantity: quantity,
        OnHand: initialOnHand,
        CommittedQty: initialCommittedQty,
        OrderedQty: initialOrderedQty,
        ItemCost: price,
        LineTotal: quantity * price,
        UoMCode: uomCode,
        UgpEntry: item.UgpEntry,
        unitMsr: uomCode,
        MeasureUnit: getUoMName(uomCode) || item.MeasureUnit || "",
        PlPaWght: 0,
        OcrCode2: "",
        OcrCode3: "",
        OcrCode4: "",
        QtyInWhs: qtyInWhs,
        ManSerNum: item.ManSerNum,
        ManBtchNum: item.ManBtchNum,
      });
    });
  };

  const handleExcelPaste = async (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text");
    if (!text || (!text.includes("\t") && !text.includes("\n"))) return;

    e.preventDefault();

    const firstWhs = warehouses.length > 0 ? warehouses[0].WhsCode : "";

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
        pastedWarehouse: cols[4]?.trim() || "",
      }))
      .filter((r) => r.itemCode);

    if (parsedRows.length === 0) return;

    const toastId = toast.loading(`Looking up ${parsedRows.length} item(s)...`);
    const itemsByCode = await fetchItemsByCodesBulk(
      parsedRows.map((r) => r.itemCode),
      (done, total) => toast.loading(`Looking up items... ${done}/${total}`, { id: toastId })
    );

    // BOM items pasted from Excel also need their components added as extra
    // rows (same behavior as picking a BOM item from ItemSelectorDialog).
    // ChildItems only carries ItemCode/ItemName/BOM-Quantity, so fetch their
    // full item-master details the same way a normally pasted item gets them.
    const childDetailsByCode = await expandChildItemCodes(itemsByCode.values());

    const buildLine = (item: Item, quantity: number, pastedWarehouse?: string) => {
      const defaultWhsLine = pastedWarehouse || item.DefaultWhse || firstWhs;
      const uomCode = resolveUoMPreferModuleName(
        item.CntUnitMsr,
        uoms,
        item.UoM,
        item.UoMCode,
        item.UoMGroupEntry,
        item.UnitsOfMeasurment
      ) || item.UoM || "";
      const qtyInWhs: any[] = item.QtyInWhs || [];
      const fromWhs = fromWarehouse || defaultWhsLine;
      const whsCode = isGoodIssue ? (toWarehouse || defaultWhsLine) : (fromWarehouse || defaultWhsLine);
      const whRecord = qtyInWhs.find((w: any) => (w.WarehouseCode || w.warehouseCode) === whsCode);
      const initialOnHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
      // Backend doesn't send per-warehouse Committed/Ordered - fall back to the
      // item's total across all warehouses so the column isn't always 0.
      const initialCommittedQty = whRecord ? (whRecord.Committed ?? whRecord.committed ?? (item as any).IsCommited ?? 0) : 0;
      const initialOrderedQty = whRecord ? (whRecord.Ordered ?? whRecord.ordered ?? (item as any).OnOrder ?? 0) : 0;
      const branchId = warehouses.find((w: any) => w.WhsCode === whsCode)?.BPLid;
      const price = item.Prices?.[0]?.PriceAmount || 0.0;

      return {
        ItemCode: item.ItemCode,
        Dscription: item.ItemName || item.ItemDescription || "",
        ...(isGoodIssue ? {} : { FromWhsCode: fromWhs }),
        FromBinLoc: "",
        ToBinLoc: "",
        FisrtBin: "",
        WhsCode: whsCode,
        BPLid: branchId,
        Quantity: quantity,
        OnHand: initialOnHand,
        CommittedQty: initialCommittedQty,
        OrderedQty: initialOrderedQty,
        ItemCost: price,
        LineTotal: quantity * price,
        UoMCode: uomCode,
        UgpEntry: item.UgpEntry,
        unitMsr: uomCode,
        MeasureUnit: getUoMName(uomCode) || item.MeasureUnit || "",
        QtyInWhs: qtyInWhs,
        ManSerNum: item.ManSerNum,
        ManBtchNum: item.ManBtchNum,
      } as (typeof lines)[number];
    };

    const newLines: typeof lines = [];
    const notFoundItems: string[] = [];

    for (const row of parsedRows) {
      const item = itemsByCode.get(row.itemCode);
      if (!item) {
        notFoundItems.push(row.itemCode);
        continue;
      }

      newLines.push(buildLine(item, row.quantity, row.pastedWarehouse));

      const children = Array.isArray((item as any).ChildItems) ? (item as any).ChildItems : [];
      children.forEach((child: any) => {
        const childQty = (child.Quantity || 1) * row.quantity;
        const childItem = childDetailsByCode.get(child.ItemCode) ||
          ({ ItemCode: child.ItemCode, ItemName: child.ItemName } as Item);

        newLines.push(buildLine(childItem, childQty, row.pastedWarehouse));
      });
    }

    if (newLines.length > 0) {
      addLines(newLines);
    }

    toast.dismiss(toastId);
    if (newLines.length > 0) {
      toast.success(`${newLines.length} item(s) added successfully.`);
    }
    if (notFoundItems.length > 0) {
      const preview = notFoundItems.slice(0, 20).join(", ");
      toast.error(`${notFoundItems.length} item(s) not found: ${preview}${notFoundItems.length > 20 ? "…" : ""}`);
    }
  };

  return (
    <div className="grid w-full min-w-0 relative pt-2 overflow-visible">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-0 pt-1 overflow-visible">
        <TabsList className={ui.tabList}>
          <TabsTrigger
            value="content"
            className={ui.tab}
          >
            Content
          </TabsTrigger>
          <TabsTrigger
            value="attachments"
            className={ui.tab}
          >
            Attachments
          </TabsTrigger>
          {showReferenceField && (
            <TabsTrigger
              value="accounting"
              className={ui.tab}
            >
              Accounting
            </TabsTrigger>
          )}
        </TabsList>
        <div className={ui.card}>

        <TabsContent value="content" className="min-w-0 overflow-visible mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6">
          <div className="relative min-w-0 overflow-visible">
            <div className="absolute -top-7 left-2 z-50">
              {!isClosed && !isEditMode && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        onClick={() => setDialogOpen(true)}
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
            <div className={`${ui.tableShell}`} onPaste={handleExcelPaste}>
              <div className="overflow-x-auto pb-2 max-w-full min-w-0">
                <ResizableTable
                  columns={columnsWithUdf}
                  data={lines}
                  emptyMessage="No items added yet."
                  onRowContextMenu={handleRowContextMenu}
                  renderRow={(line, idx) => (
                    <InvDocumentLineRow index={idx} line={line} isGoodIssue={isGoodIssue} />
                  )}
                />

                {contextMenu && (
                  <div
                    ref={menuRef}
                    style={{
                      top: contextMenu.y,
                      left: contextMenu.x,
                    }}
                    className="fixed z-50 bg-white border border-neutral-200 rounded shadow-md p-1 min-w-[200px]"
                  >
                    <button
                      type="button"
                      className="cursor-pointer w-full text-left px-3 py-2 hover:bg-neutral-100 rounded text-sm font-semibold flex items-center gap-2 text-neutral-800"
                      onClick={() => {
                        const isBatch = String(contextMenu.line.ManBtchNum).toLowerCase() === "y" || String(contextMenu.line.ManBtchNum).toLowerCase() === "tyes";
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
                        {String(contextMenu.line.ManBtchNum).toLowerCase() === "y" || String(contextMenu.line.ManBtchNum).toLowerCase() === "tyes"
                          ? "Batch Number Transactions Report"
                          : "Serial Number Transactions Report"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="attachments" className="overflow-hidden mt-0">
          <AttachmentsTab
            attachments={attachments}
            addAttachment={addAttachment}
            removeAttachment={removeAttachment}
            updateAttachment={updateAttachment}
            isTableDisabled={false}
          />
        </TabsContent>
        {showReferenceField && (
          <TabsContent value="accounting" className="mt-0 pt-6">
            <ReferencedDocumentField docType={config.type} disabled={isClosed} fieldAccess={fieldAccess} />
          </TabsContent>
        )}
        </div>
      </Tabs>

      <ItemSelectorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSelectItems={handleOnSelectItems}
        itemUsage="inventory"
      />

      <SerialNumberSelectionDialog
        open={serialModalOpen}
        onClose={() => {
          setSerialModalOpen(false);
          setSelectedLineForModal(null);
        }}
        onConfirm={(selections) => {
          const state = useInventoryDocument.getState();
          if (selections.serials) {
            Object.entries(selections.serials).forEach(([itemCode, serials]) => {
              state.setLineSerials(itemCode, serials);
            });
            toast.success("Serial numbers allocated successfully");
          }
          setSerialModalOpen(false);
          // Check if batch is still needed after serials are done
          setTimeout(() => {
            const updatedLines = useInventoryDocument.getState().lines;
            const stillNeedsBatch = linesNeedBatchAllocation(updatedLines);
            if (stillNeedsBatch) {
              setSelectedLineForModal(null);
              setBatchModalOpen(true);
            }
          }, 50);
        }}
        lines={lines as any}
        initialItemCode={selectedLineForModal?.ItemCode}
      />

      <BatchNumberSelectionDialog
        open={batchModalOpen}
        onClose={() => {
          setBatchModalOpen(false);
          setSelectedLineForModal(null);
        }}
        onConfirm={(selections) => {
          const state = useInventoryDocument.getState();
          if (selections.batches) {
            Object.entries(selections.batches).forEach(([itemCode, batches]) => {
              state.setLineBatches(itemCode, batches);
            });
            toast.success("Batch numbers allocated successfully");
          }
          setBatchModalOpen(false);
          setSelectedLineForModal(null);
        }}
        lines={lines as any}
        initialItemCode={selectedLineForModal?.ItemCode}
      />
    </div>
  );
}
