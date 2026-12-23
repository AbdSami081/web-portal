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
import { cn } from "@/lib/utils";



type TabButtonProps = {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
  id: string;
  controls: string;
};

const TAB_FILL_PATH = "M0 24 L8 3 Q9 1 12 1 L154 1 Q157 1 157.5 4 L159.5 24 Z";
const TAB_STROKE_PATH = "M0 24 L8 3 Q9 1 12 1 L154 1 Q157 1 157.5 4 L159.5 24";

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  id,
  controls,
}: TabButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-controls={controls}
      onClick={onClick}
      className={cn(
        "group relative flex min-w-0 max-w-[160px] flex-1 items-center justify-center px-0 outline-none",
        "!bg-transparent !bg-none !shadow-none",
        "font-[Arial,Tahoma,sans-serif] text-sm font-medium leading-[18px]",
        active
          ? "text-white"
          : "text-slate-300 transition-colors hover:text-white",
        active ? "z-10 h-6" : "h-[22px] border-b border-slate-300"
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 160 24"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <path
          d={TAB_FILL_PATH}
          className={active ? "fill-[#203a55]" : "fill-[#122030]"}
        />
        <path
          d={TAB_STROKE_PATH}
          fill="none"
          stroke="#D1D5DB"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <span className="relative flex h-full min-w-0 items-center justify-center gap-1 px-4 py-[1px]">
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate group-focus-visible:underline">{label}</span>
        {typeof count === "number" && count > 0 && (
          <span className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
            {count}
          </span>
        )}
      </span>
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
    <div className="relative flex w-full min-w-0 flex-col overflow-visible pt-2 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
      <div className="w-full">
        <div
          role="tablist"
          aria-label="Document sections"
          className="relative z-10 -mb-px flex items-end [&_button]:!h-auto [&_button]:!px-4 [&_button]:!py-1.5"
        >
          <div aria-hidden="true" className="w-2 shrink-0 border-b border-slate-300" />
          <TabButton
            active={activeTab === "content"}
            onClick={() => setActiveTab("content")}
            icon={FileText}
            label="Contents"
            id="production-content-tab"
            controls="production-content-panel"
          />
          <TabButton
            active={activeTab === "attachments"}
            onClick={() => setActiveTab("attachments")}
            icon={Paperclip}
            label="Attachments"
            count={attachments.length}
            id="production-attachments-tab"
            controls="production-attachments-panel"
          />
          <div aria-hidden="true" className="flex-1 border-b border-slate-300" />
        </div>

        {activeTab === "content" && (
          <div
            role="tabpanel"
            id="production-content-panel"
            aria-labelledby="production-content-tab"
            tabIndex={0}
            className="h-[270px] w-full min-w-0 max-w-full overflow-x-hidden overflow-y-auto border border-slate-300 bg-transparent p-3"
          >
            <div className="relative w-full min-w-0">
              {(config.type === DocumentType.ProductionOrder
                ? initialStatus !== "boposClosed"
                : ![
                    DocumentType.IssueForProduction,
                    DocumentType.ReceiptFromProduction,
                  ].includes(config.type)) && (
                <div className="absolute -top-5 left-2 z-50">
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
                          className="h-7 w-7 rounded-full border-2 border-[#FACC15] bg-[#2D4860] text-white shadow-sm transition-all hover:scale-110 hover:bg-[#355570] active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[2.5px]" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="right"
                        alignOffset={-6}
                        className="z-[100] border border-[#FACC15] bg-emerald-600 font-semibold text-white"
                      >
                        Add Item
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )}

              <ResizableTable
                columns={columnsWithUdf}
                data={lines}
                variant="sales"
                disabled={initialStatus === "boposClosed"}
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
        )}

        {activeTab === "attachments" && (
          <div
            role="tabpanel"
            id="production-attachments-panel"
            aria-labelledby="production-attachments-tab"
            tabIndex={0}
            className="h-[270px] overflow-y-auto border border-slate-300 bg-transparent p-3"
          >
            <AttachmentsTab
              attachments={attachments}
              addAttachment={addAttachment}
              removeAttachment={removeAttachment}
              updateAttachment={updateAttachment}
              isTableDisabled={initialStatus === "boposClosed"}
            />
          </div>
        )}
      </div>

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