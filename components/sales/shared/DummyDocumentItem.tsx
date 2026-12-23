



import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { Plus, FileText, Paperclip } from "lucide-react";
import { toast } from "sonner";

import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { useUoMStore } from "@/stores/useUoMStore";

import { ItemSelectorDialog } from "../../../modals/ItemSelectorDialog";
import { DocumentLineRow } from "./DocumentItemRow";
import { useSalesDocConfig } from "./SalesDocumentLayout";

import { Item } from "@/types/sales/Item.type";
import { DocumentType } from "@/types/master/DocumentType";

import { getCustomerPrice } from "@/lib/sap/helpers/masterDataHelper";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { isPostedSalesDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import { hasInvalidPrice } from "@/lib/sap/helpers/priceValidationHelper";
import { resolveBranchForWarehouse } from "@/lib/sap/helpers/branchHelper";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
import { cn } from "@/lib/utils";

import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLabel } from "@/components/Custom/AppLabel";

/* ------------------------------------------------------------------ */
/* Small presentational helpers                                        */
/* ------------------------------------------------------------------ */

type TabButtonProps = {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
};

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  count,
}: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex h-6 items-center gap-2 rounded-md border border-transparent px-4 text-sm font-medium transition-colors",
        active
          ? "border-[#54718b] bg-[#1f3a52] text-white shadow-sm"
          : "bg-transparent text-slate-300 hover:bg-[#1a2c3c] hover:text-white"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
      {typeof count === "number" && count > 0 && (
        <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
          {count}
        </span>
      )}
    </button>
  );
}

const isYes = (value: unknown) => {
  const v = String(value).toLowerCase();
  return v === "y" || v === "tyes";
};

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function DummyDocumentItems() {
  const { watch } = useFormContext();

  const selectedCardCode = watch("CardCode");
  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");

  const {
    lines,
    addLine,
    customer,

    attachments,
    addAttachment,
    removeAttachment,
    updateAttachment,
  } = useSalesDocument();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"content" | "attachments">(
    "content"
  );

  const config = useSalesDocConfig();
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
    null
  );
  const [serialModalOpen, setSerialModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  useEffect(() => {
    loadDocumentEssentials("O");
  }, [loadDocumentEssentials]);

  /* ----------------------------- handlers ---------------------------- */

  const handleOnSelectItems = (items: Item[]) => {
    items.forEach((item) => {
      const price = getCustomerPrice(item.Prices || []);

      const targetTaxCode = item.VatGourpSa || item.VatGroupSa || "";

      const selectedTax = freightsWithCharges.find(
        (t) => t.Code === targetTaxCode
      );

      const taxRate = Number(selectedTax?.Rate || 0);

      const defaultWhsLine = item.DefaultWhse || firstWhs;

      const qtyInWhs = item.QtyInWhs || [];
      const whRecord = qtyInWhs.find(
        (w: any) => (w.WarehouseCode || w.warehouseCode) === defaultWhsLine
      );
      const initialOnHand = whRecord ? whRecord.Qty ?? whRecord.qty ?? 0 : 0;

      const uomVal =
        resolveUoMFromCandidates(
          uoms,
          item.UoM,
          item.InventoryUOM,
          item.UoMCode,
          item.UoMGroupEntry,
          item.UnitsOfMeasurment
        ) ||
        item.UoM ||
        "";

      addLine({
        ItemCode: item.ItemCode,
        ItemName: item.ItemName || item.ItemDescription || "",
        Quantity: 1,
        OnHand: initialOnHand,
        Price: price,
        TaxCode: targetTaxCode,
        TaxRate: taxRate,
        WarehouseCode: defaultWhsLine,
        BPLid: resolveBranchForWarehouse(defaultWhsLine, warehouses),
        UoMCode: uomVal,
        MeasureUnit: item.MeasureUnit || getUoMName(uomVal) || "",
        ManSerNum: item.ManSerNum,
        ManBtchNum: item.ManBtchNum,
        QtyInWhs: qtyInWhs,
      });
    });
  };

  const handleAddItemClick = () => {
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

    setDialogOpen(true);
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

    const isSerialBatchItem = isYes(line.ManSerNum) || isYes(line.ManBtchNum);

    if (!isSerialBatchItem) return;

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      line,
    });
  };

  /* ------------------------------ columns ---------------------------- */

  const columns = [
    { key: "actions", title: "Actions", width: 80 },
    { key: "ItemCode", title: "Item Code", width: 180 },
    { key: "ItemName", title: "Item Description", width: 300 },
    { key: "Quantity", title: "Qty", width: 100 },
    { key: "OnHand", title: "Qty In Whs", width: 100 },
    { key: "Price", title: "Price", width: 120 },
    { key: "DiscountPercent", title: "Disc %", width: 120 },
    { key: "TaxCode", title: "Tax Code", width: 140 },
    { key: "TaxAmount", title: "Tax Amount (LC)", width: 180 },
    { key: "WarehouseCode", title: "Whs", width: 120 },
    { key: "BPLid", title: "Branch", width: 90 },
    { key: "UoMCode", title: "UoM Code", width: 120 },
    { key: "UoMName", title: "UoM Name", width: 150 },
    { key: "LineTotal", title: "Line Total", width: 180 },
    { key: "Freight1Type", title: "Freight 1 Type", width: 180 },
    { key: "Freight1LCAmount", title: "Freight 1 (LC)", width: 180 },
    { key: "Freight2Type", title: "Freight 2 Type", width: 180 },
    { key: "Freight2LCAmount", title: "Freight 2 (LC)", width: 180 },
    { key: "Freight3Type", title: "Freight 3 Type", width: 180 },
    { key: "Freight3LCAmount", title: "Freight 3 (LC)", width: 180 },
  ].filter((col) => {
    if (col.key === "actions") return true;
    return (
      getFieldSettings(config.type, "linesFieds", col.key).visible !== false
    );
  });

  const isFinancialDoc = isPostedSalesDocType(config.type);
  const isEditMode = Boolean(docEntry && Number(docEntry) > 0);
  const isLineUpdateBlocked = isFinancialDoc && isEditMode;
  const canAddItems = !isLineUpdateBlocked && !isTableDisabled;

  const contextLineIsBatch = contextMenu?.line
    ? isYes(contextMenu.line.ManBtchNum)
    : false;

  /* ------------------------------ render ----------------------------- */

  return (
    <div className="relative grid w-full overflow-visible mt-6 ">
      {/* Tabs */}
      <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#24384a] bg-[#121f2c] p-1">
        <TabButton
          active={activeTab === "content"}
          onClick={() => setActiveTab("content")}
          icon={FileText}
          label="Content"
        />
        <TabButton
          active={activeTab === "attachments"}
          onClick={() => setActiveTab("attachments")}
          icon={Paperclip}
          label="Attachments"
          count={attachments.length}
        />
      </div>

      {activeTab === "content" ? (
        <div className="mt-2 w-full min-w-0 rounded-md border border-[#24384a] p-3">
          <div className="mb-3 flex items-center gap-3">
            <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
              Type
            </AppLabel>

            <Select>
              <SelectTrigger className="w-48 !h-7 py-0 text-xs">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="items">Items</SelectItem>
                <SelectItem value="service">Service</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="relative w-full min-w-0">
            {!isTableDisabled && (
              <div className="absolute -top-6 left-2 z-50">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        onClick={handleAddItemClick}
                        className="h-8 w-8 rounded-full border-2 border-white bg-emerald-600 text-white shadow-sm transition-all hover:scale-110 hover:bg-emerald-700 active:scale-95"
                      >
                        <Plus className="h-4 w-4 stroke-[2.5px]" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="right"
                      className="z-[100] border-emerald-500 bg-emerald-600 font-semibold text-white"
                    >
                      Add Item
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}

            <ResizableTable
              columns={columns}
              data={lines}
              variant="sales"
              disabled={isTableDisabled}
              emptyMessage="No items added yet."
              onRowContextMenu={handleRowContextMenu}
              renderRow={(line, idx) => (
                <DocumentLineRow index={idx} line={line} />
              )}
              rowClassName={(line) =>
                hasInvalidPrice(line)
                  ? "bg-amber-50 hover:bg-amber-100"
                  : ""
              }
            />
          </div>

          {contextMenu && (
            <div
              className="fixed z-[100] w-[min(18rem,calc(100vw-1.5rem))] overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-xl"
              style={{ top: contextMenu.y, left: contextMenu.x }}
              onMouseLeave={() => setContextMenu(null)}
            >
              <button
                type="button"
                className="flex w-full items-start gap-2.5 rounded-sm px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#EDF5FC] hover:text-[#0070B1]"
                onClick={() => {
                  const isBatch = ["y", "tyes"].includes(
                    String(contextMenu.line.ManBtchNum).toLowerCase()
                  );

                  setSelectedLineForModal(contextMenu.line);

                  if (isBatch) {
                    setBatchModalOpen(true);
                  } else {
                    setSerialModalOpen(true);
                  }

                  setContextMenu(null);
                }}
              >
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0070B1]" />
                <span className="leading-5">
                  {["y", "tyes"].includes(
                    String(contextMenu.line.ManBtchNum).toLowerCase()
                  )
                    ? "Batch Number Transactions Report"
                    : "Serial Number Transactions Report"}
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <Card className="mt-2">
          <CardContent className="p-4 sm:p-5">
            <AttachmentsTab
              attachments={attachments}
              addAttachment={addAttachment}
              removeAttachment={removeAttachment}
              updateAttachment={updateAttachment}
              isTableDisabled={isTableDisabled}
            />
          </CardContent>
        </Card>
      )}

      {/* Dialogs */}
      <ItemSelectorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSelectItems={handleOnSelectItems}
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
                }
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
                }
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






