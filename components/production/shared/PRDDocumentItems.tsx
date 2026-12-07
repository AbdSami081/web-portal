// import { useState } from "react";
// import { Button } from "@/components/ui/button";
// import { useFormContext } from "react-hook-form";
// import { Item } from "@/types/sales/Item.type";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { IFPRDDocumentLineRow } from "./PRDDocumentRow";
// import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
// import { usePRDDocConfig } from "./PRDDocumentLayout";
// import { Plus } from "lucide-react";
// import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
// import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
// import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
// import { DocumentType } from "@/types/master/DocumentType";
// import { ResizableTable } from "@/components/Custom/ResizableTable";
// import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
// import { useUoMStore } from "@/stores/useUoMStore";
// import { getUoMName } from "@/lib/sap/helpers/uomHelper";
// import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
// import { getFieldSettings } from "@/lib/config/Client/clientSettings";

// export function PRDDocumentItems() {
//   const { watch } = useFormContext();
//   const productionOrderType = watch("ProductionOrderType");
//   const headerWarehouse = watch("Warehouse");
//   const itemNo = watch("ItemNo");
//   const { lines, addLine, customer, warehouses, attachments, addAttachment, removeAttachment, updateAttachment, initialStatus } = useIFPRDDocument();
//   const fieldAccess = useIFPRDDocument((s) => s.fieldAccess);
//   const config = usePRDDocConfig();
//   const uoms = useUoMStore((state) => state.uoms);
//   const [dialogOpen, setDialogOpen] = useState(false);
//   const [activeTab, setActiveTab] = useState("content");

//   const handleOnSelectItems = (items: Item[]) => {
//     items.forEach((item: Item) => {
//       const isResource = item.SelectorType === "resource";
//       const resourceWarehouses = Array.isArray(item.ResourceWarehouses) ? item.ResourceWarehouses : [];
//       const issueType = item.IssueMethod === "rimBackflush" ? "im_Backflush" : "im_Manual";

//       addLine({
//         ItemNo: item.ItemCode,
//         ItemName: item.ItemName || item.ItemDescription || "",
//         PlannedQuantity: 1,
//         Warehouse: headerWarehouse || resourceWarehouses[0]?.Warehouse || (warehouses.length > 0 ? warehouses[0].WhsCode : ""),
//         ItemType: isResource ? "pit_Resource" : "pit_Item",
//         BaseQuantity: 1,
//         BaseRatio: 0,
//         IssuedQuantity: 0,
//         UoMCode: isResource
//           ? resolveUoMFromCandidates(uoms, item.UnitOfMeasure, item.UoM) || item.UnitOfMeasure || ""
//           : resolveUoMFromCandidates(uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "",
//         MeasureUnit: item.MeasureUnit || (isResource
//           ? getUoMName(resolveUoMFromCandidates(uoms, item.UnitOfMeasure, item.UoM) || item.UnitOfMeasure || "")
//           : getUoMName(resolveUoMFromCandidates(uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "")),
//         UgpEntry: item.UgpEntry,
//         ProductionOrderIssueType: isResource ? issueType : "im_Manual"
//       });
//     });
//   };

//   const columns = [
//     config.itemColumns.actions && {
//       key: "actions",
//       title: "Actions",
//       width: 80,
//     },
//     config.itemColumns.orderNumber && fieldAccess.includes("OrderNumber") && {
//       key: "OrderNumber",
//       title: "Order Number",
//       width: 140,
//     },
//     config.itemColumns.type && fieldAccess.includes("ItemType") && {
//       key: "ItemType",
//       title: "Type",
//       width: 120,
//     },
//     config.itemColumns.itemCode && fieldAccess.includes("ItemNo") && {
//       key: "ItemNo",
//       title: "Item No",
//       width: 180,
//     },
//     config.itemColumns.itemDescription && fieldAccess.includes("ItemName") && {
//       key: "ItemName",
//       title: "Item Description",
//       width: 260,
//     },
//     config.itemColumns.baseQty && fieldAccess.includes("BaseQuantity") && {
//       key: "BaseQuantity",
//       title: "Base Qty",
//       width: 130,
//     },
//     config.itemColumns.baseRatio && fieldAccess.includes("BaseRatio") && {
//       key: "BaseRatio",
//       title: "Base Ratio",
//       width: 130,
//     },
//     config.itemColumns.plannedQty && fieldAccess.includes("PlannedQuantity") && {
//       key: "PlannedQuantity",
//       title: "Planned Qty",
//       width: 140,
//     },
//     config.itemColumns.issued && fieldAccess.includes("IssuedQuantity") && {
//       key: "IssuedQuantity",
//       title: "Issued",
//       width: 120,
//     },
//     config.itemColumns.openQty && fieldAccess.includes("PlannedQuantity") && {
//       key: "OpenQuantity",
//       title: "Open Qty",
//       width: 120,
//     },
//     config.itemColumns.available && {
//       key: "AvailableQuantity",
//       title: "Available",
//       width: 120,
//     },
//     config.itemColumns.uomCode && fieldAccess.includes("UoMCode") && {
//       key: "UoMCode",
//       title: "UoM Code",
//       width: 120,
//     },
//     config.itemColumns.uomName && fieldAccess.includes("MeasureUnit") && {
//       key: "UoMName",
//       title: "UoM Name",
//       width: 130,
//     },
//     config.itemColumns.warehouse && fieldAccess.includes("Warehouse") && {
//       key: "Warehouse",
//       title: "Warehouse",
//       width: 180,
//     },
//     config.itemColumns.issueMethod && fieldAccess.includes("ProductionOrderIssueType") && {
//       key: "ProductionOrderIssueType",
//       title: "Issue Method",
//       width: 170,
//     },
//     config.itemColumns.project &&
//       fieldAccess.includes("Project") &&
//       getFieldSettings(config.type, "linesFieds", "Project").visible !== false && {
//         key: "Project",
//         title: "Project",
//         width: 140,
//       },
//   ].filter(Boolean) as {
//     key: string;
//     title: string;
//     width: number;
//   }[];

//   const lineUdfs = useLineUDFs(config.type);
//   const columnsWithUdf = [...columns, ...lineUdfColumns(lineUdfs, fieldAccess)];

//   return (
//     <div className="grid w-full relative pt-2 overflow-visible">
//       <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full pt-1 overflow-x-auto">
//         <TabsList className="grid w-[240px] grid-cols-2 mb-4 bg-neutral-900 p-1 rounded-lg h-9 border border-neutral-800">
//           <TabsTrigger
//             value="content"
//             className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 data-[state=active]:shadow-sm"
//           >
//             Content
//           </TabsTrigger>
//           <TabsTrigger
//             value="attachments"
//             className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 data-[state=active]:shadow-sm"
//           >
//             Attachments
//           </TabsTrigger>
//         </TabsList>

//         <TabsContent value="content" className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 overflow-x-auto">
//           <div className="relative overflow-visible">
//             <div className="absolute -top-6 left-2 z-50">
//               {(config.type === DocumentType.ProductionOrder ? initialStatus !== "boposClosed" : ![DocumentType.IssueForProduction, DocumentType.ReceiptFromProduction].includes(config.type)) && (
//                 <TooltipProvider>
//                   <Tooltip>
//                     <TooltipTrigger asChild>
//                       <Button
//                         type="button"
//                         size="icon"
//                         onClick={() => {
//                           if (!itemNo) {
//                             const field = document.getElementById("item-no-field");
//                             if (field) {
//                               field.classList.add("animate-glow-red-blink");
//                               setTimeout(() => {
//                                 field.classList.remove("animate-glow-red-blink");
//                               }, 3000);
//                             }
//                             return;
//                           }
//                           setDialogOpen(true);
//                         }}
//                         className="h-9 w-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-all hover:scale-110 active:scale-95 flex items-center justify-center border-2 border-white"
//                       >
//                         <Plus className="h-5 w-5 stroke-[2.5px]" />
//                       </Button>
//                     </TooltipTrigger>
//                     <TooltipContent
//                       side="right"
//                       className="bg-emerald-600 text-white border-emerald-500 font-semibold shadow-[0_0_20px_rgba(16,185,129,0.6)] animate-in fade-in-0 zoom-in-95 duration-300"
//                     >
//                       Add Item
//                     </TooltipContent>
//                   </Tooltip>
//                 </TooltipProvider>
//               )}
//             </div>
//             <div className={`relative border rounded ${[DocumentType.IssueForProduction, DocumentType.ReceiptFromProduction].includes(config.type) ? '' : 'overflow-x-auto'}`}>
//               <div className={`w-full pb-2 ${[DocumentType.IssueForProduction, DocumentType.ReceiptFromProduction].includes(config.type) ? '' : 'overflow-x-auto'}`}>
//                 <ResizableTable
//                   columns={columnsWithUdf}
//                   data={lines}
//                   emptyMessage="No items added yet."
//                   renderRow={(line, idx) => (
//                     <IFPRDDocumentLineRow
//                       index={idx}
//                       line={line}
//                       warehouses={warehouses}
//                     />
//                   )}
//                 />
//               </div>
//             </div>
//           </div>
//         </TabsContent>

//         <TabsContent value="attachments" className="overflow-hidden mt-0">
//           <AttachmentsTab
//             attachments={attachments}
//             addAttachment={addAttachment}
//             removeAttachment={removeAttachment}
//             updateAttachment={updateAttachment}
//             isTableDisabled={initialStatus === "boposClosed"}
//           />
//         </TabsContent>
//       </Tabs>

//       <ItemSelectorDialog
//         open={dialogOpen}
//         onClose={() => setDialogOpen(false)}
//         onSelectItems={handleOnSelectItems}
//         itemUsage="inventory"
//         showTypeToggle={config.type === DocumentType.ProductionOrder}
//       />
//     </div>
//   );
// }





//////OLD CODE ABOVE AND NEW CODE DOWN//////////////

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFormContext } from "react-hook-form";
import { Item } from "@/types/sales/Item.type";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IFPRDDocumentLineRow } from "./PRDDocumentRow";
import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
import { usePRDDocConfig } from "./PRDDocumentLayout";
import { FileText, Paperclip, Plus } from "lucide-react";
import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { DocumentType } from "@/types/master/DocumentType";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
import { useUoMStore } from "@/stores/useUoMStore";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";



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
        "relative -mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
        active
          ? "border-[#465fff]   text-[#465fff] "
          : "border-transparent text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
      {typeof count === "number" && count > 0 && (
        <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
          {count}
        </span>
      )}
    </button>
  );
}



export function PRDDocumentItems() {
  const { watch } = useFormContext();
  const productionOrderType = watch("ProductionOrderType");
  const headerWarehouse = watch("Warehouse");
  const itemNo = watch("ItemNo");
  const { lines, addLine, customer, warehouses, attachments, addAttachment, removeAttachment, updateAttachment, initialStatus } = useIFPRDDocument();
  const fieldAccess = useIFPRDDocument((s) => s.fieldAccess);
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

  const columns = [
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
  <div className="relative grid w-full min-w-0 overflow-visible pt-2">

    {/* ==================== TABS ==================== */}
    <div className="flex items-center gap-1 border-b border-border">
      <TabButton
        active={activeTab === "content"}
        onClick={() => setActiveTab("content")}
        icon={FileText}
        label="CONTENT"
      />

      <TabButton
        active={activeTab === "attachments"}
        onClick={() => setActiveTab("attachments")}
        icon={Paperclip}
        label="ATTACHMENTS"
        count={attachments.length}
      />
    </div>

    {/* ==================== CONTENT TAB ==================== */}
    {activeTab === "content" && (
      <div className="relative w-full min-w-0 pt-6">

        {/* ==================== ADD ITEM BUTTON ==================== */}
        {(config.type === DocumentType.ProductionOrder
          ? initialStatus !== "boposClosed"
          : ![
              DocumentType.IssueForProduction,
              DocumentType.ReceiptFromProduction,
            ].includes(config.type)) && (
          <div className="absolute -top-1 left-2 z-30">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    onClick={() => {
                      if (!itemNo) {
                        const field =
                          document.getElementById("item-no-field");

                        if (field) {
                          field.classList.add(
                            "animate-glow-red-blink"
                          );

                          setTimeout(() => {
                            field.classList.remove(
                              "animate-glow-red-blink"
                            );
                          }, 3000);
                        }

                        return;
                      }

                      setDialogOpen(true);
                    }}
                    className="
                      h-8 w-8
                      rounded-full
                      border-2 border-white
                      bg-emerald-600
                      text-white
                      shadow-sm
                      transition-all
                      hover:scale-110
                      hover:bg-emerald-700
                      active:scale-95
                    "
                  >
                    <Plus className="h-4 w-4 stroke-[2.5px]" />
                  </Button>
                </TooltipTrigger>

                <TooltipContent
                  side="right"
                  className="
                    border-emerald-500
                    bg-emerald-600
                    font-semibold
                    text-white
                    shadow-[0_0_20px_rgba(16,185,129,0.3)]
                  "
                >
                  Add Item
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        {/* ==================== INVENTORY TABLE ==================== */}
        <div
          className={`
            relative
            w-full
            min-w-0
            rounded-md
            border
            border-slate-300
            bg-white
            shadow-sm
            ${
              [
                DocumentType.IssueForProduction,
                DocumentType.ReceiptFromProduction,
              ].includes(config.type)
                ? "overflow-hidden"
                : "overflow-hidden"
            }
          `}
        >
          {/* TABLE SCROLL CONTAINER */}
          <div
            className="
              w-full
              min-w-0
              overflow-auto
              overscroll-contain
            "
            style={{
              height: "220px",
              scrollbarWidth: "thin",
              scrollbarColor: "#94a3b8 #f1f5f9",
            }}
          >
            <div className="w-full min-w-0 pb-2">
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
      </div>
    )}

    {/* ==================== ATTACHMENTS TAB ==================== */}
    {activeTab === "attachments" && (
      <Card className="mt-3">
        <CardContent className="p-4 sm:p-5">
          <AttachmentsTab
            attachments={attachments}
            addAttachment={addAttachment}
            removeAttachment={removeAttachment}
            updateAttachment={updateAttachment}
            isTableDisabled={initialStatus === "boposClosed"}
          />
        </CardContent>
      </Card>
    )}

    {/* ==================== ITEM SELECTOR DIALOG ==================== */}
    <ItemSelectorDialog
      open={dialogOpen}
      onClose={() => setDialogOpen(false)}
      onSelectItems={handleOnSelectItems}
      itemUsage="inventory"
      showTypeToggle={
        config.type === DocumentType.ProductionOrder
      }
    />

  </div>
);




}