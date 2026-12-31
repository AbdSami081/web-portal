import { ui } from "@/lib/ui/classes";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useFormContext } from "react-hook-form";
import { Item } from "@/types/sales/Item.type";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IFPRDDocumentLineRow } from "./PRDDocumentRow";
import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
import { usePRDDocConfig } from "./PRDDocumentLayout";
import { Plus } from "lucide-react";
import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { ReferencedDocumentField } from "@/components/shared/ReferencedDocumentField";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { isReferencedDocumentPage } from "@/lib/config/referencedDocuments";
import { DocumentType } from "@/types/master/DocumentType";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
import { useUoMStore } from "@/stores/useUoMStore";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { toast } from "sonner";
import { fetchItemsByCodesBulk } from "@/lib/sap/helpers/itemCacheHelper";
import { MAX_EXCEL_PASTE_ROWS } from "@/lib/constants/excelPaste";
import { parseItemExcelPaste } from "@/lib/sap/helpers/itemExcelPaste";

export function PRDDocumentItems() {
  const pathname = usePathname();
  const showReferencedDocument = isReferencedDocumentPage(pathname);
  const editingLayout = useUicEditContext().enabled;
  const { watch } = useFormContext();
  const productionOrderType = watch("ProductionOrderType");
  const headerWarehouse = watch("Warehouse");
  const itemNo = watch("ItemNo");
  const { lines, addLine, addLines, customer, warehouses, attachments, addAttachment, removeAttachment, updateAttachment, initialStatus } = useIFPRDDocument();
  const fieldAccess = useIFPRDDocument((s) => s.fieldAccess);
  const showReferenceField = showReferencedDocument && (editingLayout || fieldAccess.includes("ReferencedDocument"));
  const config = usePRDDocConfig();
  const uoms = useUoMStore((state) => state.uoms);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("content");

  const handleOnSelectItems = (items: Item[]) => {
    items.forEach((item: Item) => {
      const isResource = item.SelectorType === "resource";
      const resourceWarehouses = Array.isArray(item.ResourceWarehouses) ? item.ResourceWarehouses : [];
      const issueType = item.IssueMethod === "rimBackflush" ? "im_Backflush" : "im_Manual";

      addLine({
        ItemNo: item.ItemCode,
        ItemName: item.ItemName || item.ItemDescription || "",
        PlannedQuantity: 1,
        Warehouse: headerWarehouse || resourceWarehouses[0]?.Warehouse || (warehouses.length > 0 ? warehouses[0].WhsCode : ""),
        ItemType: isResource ? "pit_Resource" : "pit_Item",
        BaseQuantity: 1,
        BaseRatio: 0,
        IssuedQuantity: 0,
        UoMCode: isResource
          ? resolveUoMFromCandidates(uoms, item.UnitOfMeasure, item.UoM) || item.UnitOfMeasure || ""
          : resolveUoMFromCandidates(uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "",
        MeasureUnit: item.MeasureUnit || (isResource
          ? getUoMName(resolveUoMFromCandidates(uoms, item.UnitOfMeasure, item.UoM) || item.UnitOfMeasure || "")
          : getUoMName(resolveUoMFromCandidates(uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "")),
        UgpEntry: item.UgpEntry,
        ProductionOrderIssueType: isResource ? issueType : "im_Manual"
      });
    });
  };

  const handleExcelPaste = async (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text");
    if (!text || (!text.includes("\t") && !text.includes("\n"))) return;

    e.preventDefault();

    let rawRows = text.trim().split(/\r?\n/).map((row) => row.split("\t"));
    if (rawRows.length > MAX_EXCEL_PASTE_ROWS) {
      toast.error(
        `Pasted ${rawRows.length} rows — only the first ${MAX_EXCEL_PASTE_ROWS} were processed. Paste the rest separately.`
      );
      rawRows = rawRows.slice(0, MAX_EXCEL_PASTE_ROWS);
    }

    const { rows: parsedRows, unknownHeaders } = parseItemExcelPaste(
      rawRows.map((cols) => cols.join("\t")).join("\n"),
      {},
      [],
      ["itemCode", "quantity", "warehouse"]
    );

    if (unknownHeaders.length > 0) {
      toast.warning(
        `These columns were not recognised and were skipped: ${unknownHeaders.join(", ")}`
      );
    }

    if (parsedRows.length === 0) return;

    const toastId = toast.loading(`Looking up ${parsedRows.length} item(s)...`);
    const itemsByCode = await fetchItemsByCodesBulk(
      parsedRows.map((r) => r.itemCode),
      (done, total) => toast.loading(`Looking up items... ${done}/${total}`, { id: toastId })
    );

    const newLines: typeof lines = [];
    const notFoundItems: string[] = [];

    for (const row of parsedRows) {
      const item = itemsByCode.get(row.itemCode);
      if (!item) {
        notFoundItems.push(row.itemCode);
        continue;
      }

      const uomCode =
        resolveUoMFromCandidates(uoms, item.UoM, item.UoMCode, item.UgpEntry, item.UnitsOfMeasurment) ||
        item.UoM ||
        "";

      newLines.push({
        ItemNo: item.ItemCode,
        ItemName: item.ItemName || item.ItemDescription || "",
        PlannedQuantity: row.quantity,
        Warehouse:
          row.warehouse ||
          headerWarehouse ||
          item.DefaultWhse ||
          (warehouses.length > 0 ? warehouses[0].WhsCode : ""),
        ItemType: "pit_Item",
        BaseQuantity: 1,
        BaseRatio: 0,
        IssuedQuantity: 0,
        UoMCode: uomCode,
        MeasureUnit: item.MeasureUnit || getUoMName(uomCode),
        UgpEntry: item.UgpEntry,
        ProductionOrderIssueType: "im_Manual",
      } as (typeof lines)[number]);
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
      toast.error(
        `${notFoundItems.length} item(s) not found: ${preview}${notFoundItems.length > 20 ? "…" : ""}`
      );
    }
  };

  const columns = [
    {
      key: "serial",
      title: "S#",
      width: 48,
    },
    config.itemColumns.actions && {
      key: "actions",
      title: "Actions",
      width: 80,
    },
    config.itemColumns.orderNumber && fieldAccess.includes("OrderNumber") && {
      key: "OrderNumber",
      title: "Order Number",
      width: 140,
    },
    config.itemColumns.type && fieldAccess.includes("ItemType") && {
      key: "ItemType",
      title: "Type",
      width: 120,
    },
    config.itemColumns.itemCode && fieldAccess.includes("ItemNo") && {
      key: "ItemNo",
      title: "Item No",
      width: 180,
    },
    config.itemColumns.itemDescription && fieldAccess.includes("ItemName") && {
      key: "ItemName",
      title: "Item Description",
      width: 260,
    },
    config.itemColumns.baseQty && fieldAccess.includes("BaseQuantity") && {
      key: "BaseQuantity",
      title: "Base Qty",
      width: 130,
    },
    config.itemColumns.baseRatio && fieldAccess.includes("BaseRatio") && {
      key: "BaseRatio",
      title: "Base Ratio",
      width: 130,
    },
    config.itemColumns.plannedQty && fieldAccess.includes("PlannedQuantity") && {
      key: "PlannedQuantity",
      title: "Planned Qty",
      width: 140,
    },
    config.itemColumns.issued && fieldAccess.includes("IssuedQuantity") && {
      key: "IssuedQuantity",
      title: "Issued",
      width: 120,
    },
    config.itemColumns.openQty && fieldAccess.includes("PlannedQuantity") && {
      key: "OpenQuantity",
      title: "Open Qty",
      width: 120,
    },
    config.itemColumns.available && {
      key: "AvailableQuantity",
      title: "Available",
      width: 120,
    },
    config.itemColumns.uomCode && fieldAccess.includes("UoMCode") && {
      key: "UoMCode",
      title: "UoM Code",
      width: 120,
    },
    config.itemColumns.uomName && fieldAccess.includes("MeasureUnit") && {
      key: "UoMName",
      title: "UoM Name",
      width: 130,
    },
    config.itemColumns.warehouse && fieldAccess.includes("Warehouse") && {
      key: "Warehouse",
      title: "Warehouse",
      width: 180,
    },
    config.itemColumns.issueMethod && fieldAccess.includes("ProductionOrderIssueType") && {
      key: "ProductionOrderIssueType",
      title: "Issue Method",
      width: 170,
    },
    config.itemColumns.project &&
      fieldAccess.includes("Project") &&
      getFieldSettings(config.type, "linesFieds", "Project").visible !== false && {
        key: "Project",
        title: "Project",
        width: 140,
      },
  ].filter(Boolean) as {
    key: string;
    title: string;
    width: number;
  }[];

  const lineUdfs = useLineUDFs(config.type);
  const columnsWithUdf = [...columns, ...lineUdfColumns(lineUdfs, fieldAccess)];

  return (
    <div className="grid w-full relative pt-2 overflow-visible">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full pt-1 overflow-x-auto">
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

        <TabsContent value="content" className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 overflow-x-auto">
          <div className="relative overflow-visible">
            <div className="absolute -top-6 left-2 z-50">
              {(config.type === DocumentType.ProductionOrder ? initialStatus !== "boposClosed" : ![DocumentType.IssueForProduction, DocumentType.ReceiptFromProduction].includes(config.type)) && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        onClick={() => {
                          if (!itemNo) {
                            const field = document.getElementById("item-no-field");
                            if (field) {
                              field.classList.add("animate-glow-red-blink");
                              setTimeout(() => {
                                field.classList.remove("animate-glow-red-blink");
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
            <div className={`${ui.tableShell}`} onPaste={handleExcelPaste}>
              <div className={`w-full pb-2 ${[DocumentType.IssueForProduction, DocumentType.ReceiptFromProduction].includes(config.type) ? '' : 'overflow-x-auto'}`}>
                <ResizableTable
                  columns={columnsWithUdf}
                  data={lines}
                  emptyMessage="No items added yet."
                  renderRow={(line, idx) => (
                    <IFPRDDocumentLineRow
                      index={idx}
                      line={line}
                      warehouses={warehouses}
                    />
                  )}
                />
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
            isTableDisabled={initialStatus === "boposClosed"}
          />
        </TabsContent>
        {showReferenceField && (
          <TabsContent value="accounting" className="mt-0 pt-6">
            <ReferencedDocumentField
              docType={config.type}
              disabled={initialStatus === "boposClosed"}
              fieldAccess={fieldAccess}
            />
          </TabsContent>
        )}
        </div>
      </Tabs>

      <ItemSelectorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSelectItems={handleOnSelectItems}
        itemUsage="inventory"
        showTypeToggle={config.type === DocumentType.ProductionOrder}
      />
    </div>
  );
}


