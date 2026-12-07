// import { useEffect, useState } from "react";
// import { useSalesDocument } from "@/stores/sales/useSalesDocument";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select";
// import { AppLabel } from "@/components/Custom/AppLabel";
// import { ItemSelectorDialog } from "../../../modals/ItemSelectorDialog";
// import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
// import { DocumentLineRow } from "./DocumentItemRow";
// import { useFormContext } from "react-hook-form";
// import { Item } from "@/types/sales/Item.type";
// import { BusinessPartner } from "@/types/sales/businessPartner.type";
// import { getCustomerPrice } from "@/lib/sap/helpers/masterDataHelper";
// import { DocumentType } from "@/types/master/DocumentType";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { useSalesDocConfig } from "./SalesDocumentLayout";
// import { Plus, FileText, Search } from "lucide-react";
// import {
//   Tooltip,
//   TooltipContent,
//   TooltipProvider,
//   TooltipTrigger,
// } from "@/components/ui/tooltip";
// import { toast } from "sonner";
// import { fetchItemsByCodesBulk } from "@/lib/sap/helpers/itemCacheHelper";
// import { MAX_EXCEL_PASTE_ROWS } from "@/lib/constants/excelPaste";
// import { BulkResultModal, type BulkResultRow } from "@/components/shared/BulkResultModal";
// import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
// import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
// import { useUoMStore } from "@/stores/useUoMStore";
// import { getUoMName } from "@/lib/sap/helpers/uomHelper";
// import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
// import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
// import { ResizableTable } from "@/components/Custom/ResizableTable";
// import { getFieldSettings } from "@/lib/config/Client/clientSettings";
// import { resolveUoMPreferModuleName } from "@/utils/inventoryUom";
// import { isPostedSalesDocType } from "@/lib/sap/helpers/postedDocumentHelper";
// import { hasInvalidPrice } from "@/lib/sap/helpers/priceValidationHelper";
// import { resolveBranchForWarehouse } from "@/lib/sap/helpers/branchHelper";
// import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
// import { useApprovalSettings } from "@/hooks/useApprovalSettings";
// import { costingCodeField, cogsCostingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
// import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";

// export function DocumentItems() {
//   const { watch, setValue, register } = useFormContext();

//   const selectedCardCode = watch("CardCode");
//   const docStatus = watch("DocStatus");

//   const {
//     lines,
//     addLine,
//     addLines,
//     clearLines,
//     customer,

//     attachments,
//     addAttachment,
//     removeAttachment,
//     updateAttachment,
//   } = useSalesDocument();

//   const [dialogOpen, setDialogOpen] = useState(false);

//   const [activeTab, setActiveTab] = useState("content");

//   const [fatherCardModalOpen, setFatherCardModalOpen] = useState(false);

//   const documentMode = useSalesDocument(
//   (state) => state.documentMode
// );

// const setDocumentMode = useSalesDocument(
//   (state) => state.setDocumentMode
// );
//   const [serviceLines, setServiceLines] = useState<any[]>([]);
//   const config = useSalesDocConfig();

//   const isARInvoice = config.type === DocumentType.ARInvoice;

//   const isTableDisabled = config.isDisabledTable(docStatus);

//   const { freightsWithCharges, warehouses, loadDocumentEssentials } =
//     useMasterDataStore();

//   const uoms = useUoMStore((state) => state.uoms);

//   const firstWhs = warehouses.length > 0 ? warehouses[0].WarehouseCode : "";

//   const [contextMenu, setContextMenu] = useState<{
//     x: number;
//     y: number;
//     line?: any;
//   } | null>(null);

//   const [selectedLineForModal, setSelectedLineForModal] = useState<any | null>(
//     null,
//   );

//   const [serialModalOpen, setSerialModalOpen] = useState(false);

//   const [batchModalOpen, setBatchModalOpen] = useState(false);
//   const [excelPasteResultOpen, setExcelPasteResultOpen] = useState(false);
//   const [excelPasteResultRows, setExcelPasteResultRows] = useState<BulkResultRow[]>([]);

//   useEffect(() => {
//     loadDocumentEssentials("O");
//   }, [loadDocumentEssentials]);

//  const handleOnSelectItems = (items: Item[]) => {
//   if (documentMode === "service") {
//     items.forEach((service: any) => {
//       const accountCode =
//         service.Code ||
//         service.VisCode ||
//         service.AccountCode ||
//         service.ItemCode ||
//         "";

//       const accountName =
//         service.Name ||
//         service.AccountName ||
//         service.ItemName ||
//         "";

//       const description =
//         service.Description ||
//         service.ItemDescription ||
//         service.Name ||
//         service.ItemName ||
//         "";

//       const price = Number(
//         service.Price ||
//         service.UnitPrice ||
//         service.Amount ||
//         0
//       );

//       const targetTaxCode =
//         service.VatGroupSa ||
//         service.VatGourpSa ||
//         service.TaxCode ||
//         "";

//       const selectedTax = freightsWithCharges.find(
//         (t) => t.Code === targetTaxCode
//       );

//       const taxRate = Number(
//         service.TaxRate ||
//         selectedTax?.Rate ||
//         0
//       );

//       addLine({
//   ItemCode: accountCode,
//   AccountCode: accountCode,
//   AccountName: accountName,
//   Description: description,

//   Quantity: 0,
//   OnHand: 0,

//   Price: 0,
//   DiscountPercent: Number(
//     service.DiscountPercent ||
//     service.Discount ||
//     0
//   ),

//   TaxCode: targetTaxCode,
//   TaxRate: taxRate,
//   TaxAmount: 0,
//   LineTotal: 0,

//   Freight1Type: "",
//   Freight1LCAmount: 0,
//   Freight1TaxGroup: "",

//   Freight2Type: "",
//   Freight2LCAmount: 0,
//   Freight2TaxGroup: "",

//   Freight3Type: "",
//   Freight3LCAmount: 0,
//   Freight3TaxGroup: "",
// });
//     });

//     setDialogOpen(false);
//     return;
//   }

//   items.forEach((item: Item) => {
//     const price = getCustomerPrice(item.Prices || []);

//     const targetTaxCode =
//       item.VatGourpSa ||
//       item.VatGroupSa ||
//       "";

//     const selectedTax = freightsWithCharges.find(
//       (t) => t.Code === targetTaxCode
//     );

//     const taxRate = Number(selectedTax?.Rate || 0);

//     const defaultWhsLine =
//       item.DefaultWhse || firstWhs;

//     const qtyInWhs = item.QtyInWhs || [];

//     const whRecord = qtyInWhs.find(
//       (w: any) =>
//         (w.WarehouseCode || w.warehouseCode) ===
//         defaultWhsLine
//     );

//     const initialOnHand = whRecord
//       ? whRecord.Qty ?? whRecord.qty ?? 0
//       : 0;

//    const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";

//     addLine({
//       ItemCode: item.ItemCode,
//       ItemName:
//         item.ItemName ||
//         item.ItemDescription ||
//         "",

//       Quantity: 1,
//       OnHand: initialOnHand,
//       Price: price,

//       TaxCode: targetTaxCode,
//       TaxRate: taxRate,

//       WarehouseCode: defaultWhsLine,

//       BPLid: resolveBranchForWarehouse(
//         defaultWhsLine,
//         warehouses
//       ),

//       UoMCode: uomVal,
//       UgpEntry: item.UgpEntry,

//       MeasureUnit:
//         item.MeasureUnit ||
//         getUoMName(uomVal) ||
//         "",

//       ManSerNum: item.ManSerNum,
//       ManBtchNum: item.ManBtchNum,
//       QtyInWhs: qtyInWhs,
//     });
//   });

//   setDialogOpen(false);
// };

//   // Paste tab-separated rows copied from Excel straight into the line table:
//   // ItemCode <tab> Quantity <tab> Price <tab> DiscountPercent <tab> WarehouseCode.
//   // Reuses the same item-line construction as handleOnSelectItems so pasted
//   // lines come out identical to manually-added ones (tax, branch, UoM, etc.).
//   const handleExcelPaste = async (e: React.ClipboardEvent) => {
//     if (documentMode === "service") return;
//     if (!customer?.CardCode) {
//       e.preventDefault();
//       toast.error("Please select a customer first.");
//       return;
//     }

//     const text = e.clipboardData.getData("text");
//     if (!text || (!text.includes("\t") && !text.includes("\n"))) return;

//     e.preventDefault();

//     let rawRows = text.trim().split(/\r?\n/).map((row) => row.split("\t"));
//     if (rawRows.length > MAX_EXCEL_PASTE_ROWS) {
//       toast.error(
//         `Pasted ${rawRows.length} rows — only the first ${MAX_EXCEL_PASTE_ROWS} were processed. Paste the rest separately.`
//       );
//       rawRows = rawRows.slice(0, MAX_EXCEL_PASTE_ROWS);
//     }

//     const parsedRows = rawRows
//       .map((cols) => ({
//         itemCode: cols[0]?.trim() || "",
//         quantity: Number(cols[1]?.trim()) || 1,
//         pastedPrice: Number(cols[2]?.trim()) || 0,
//         discountPercent: Number(cols[3]?.trim()) || 0,
//         pastedWarehouse: cols[4]?.trim() || "",
//       }))
//       .filter((r) => r.itemCode);

//     if (parsedRows.length === 0) return;

//     // Bulk-fetch all item codes in chunked requests (not one request per
//     // row), then commit every resulting line in a single store update —
//     // keeps this responsive for pastes from a handful of rows up to tens of
//     // thousands.
//     const toastId = toast.loading(`Looking up ${parsedRows.length} item(s)...`);
//     const itemsByCode = await fetchItemsByCodesBulk(
//       parsedRows.map((r) => r.itemCode),
//       (done, total) => toast.loading(`Looking up items... ${done}/${total}`, { id: toastId })
//     );

//     const newLines: typeof lines = [];
//     const resultRows: BulkResultRow[] = [];

//     for (const row of parsedRows) {
//       const item = itemsByCode.get(row.itemCode);
//       if (!item) {
//         resultRows.push({ label: row.itemCode, status: "error", detail: "Item not found" });
//         continue;
//       }

//       const price = row.pastedPrice || getCustomerPrice(item.Prices || []);
//       const targetTaxCode = item.VatGourpSa || item.VatGroupSa || "";
//       const selectedTax = freightsWithCharges.find((t) => t.Code === targetTaxCode);
//       const taxRate = Number(selectedTax?.Rate || 0);
//       const defaultWhsLine = row.pastedWarehouse || item.DefaultWhse || firstWhs;
//       const qtyInWhs = item.QtyInWhs || [];
//       const whRecord = qtyInWhs.find(
//         (w: any) => (w.WarehouseCode || w.warehouseCode) === defaultWhsLine
//       );
//       const initialOnHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
//       const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";

//       newLines.push({
//         ItemCode: item.ItemCode,
//         ItemName: item.ItemName || item.ItemDescription || "",
//         Quantity: row.quantity,
//         OnHand: initialOnHand,
//         Price: price,
//         DiscountPercent: row.discountPercent,
//         TaxCode: targetTaxCode,
//         TaxRate: taxRate,
//         WarehouseCode: defaultWhsLine,
//         BPLid: resolveBranchForWarehouse(defaultWhsLine, warehouses),
//         UoMCode: uomVal,
//         UgpEntry: item.UgpEntry,
//         MeasureUnit: item.MeasureUnit || getUoMName(uomVal) || "",
//         ManSerNum: item.ManSerNum,
//         ManBtchNum: item.ManBtchNum,
//         QtyInWhs: qtyInWhs,
//       } as (typeof lines)[number]);
//       resultRows.push({ label: `${item.ItemCode} — qty ${row.quantity}`, status: "success", detail: "Added" });
//     }

//     if (newLines.length > 0) {
//       addLines(newLines);
//     }

//     toast.dismiss(toastId);
//     setExcelPasteResultRows(resultRows);
//     setExcelPasteResultOpen(true);
//   };

//   const handleRowContextMenu = (e: React.MouseEvent, line: any) => {
//     e.preventDefault();

//     const isSerialBatchDocument = [
//       DocumentType.Delivery,
//       DocumentType.ARInvoice,
//       DocumentType.SalesReturn,
//       DocumentType.Return,
//       DocumentType.CreditMemo,
//       DocumentType.ARCreditMemo,
//     ].includes(config.type);

//     if (!isSerialBatchDocument) return;

//     const isSerial =
//       String(line.ManSerNum).toLowerCase() === "y" ||
//       String(line.ManSerNum).toLowerCase() === "tyes";

//     const isBatch =
//       String(line.ManBtchNum).toLowerCase() === "y" ||
//       String(line.ManBtchNum).toLowerCase() === "tyes";

//     const isSerialBatchItem = isSerial || isBatch;

//     if (!isSerialBatchItem) return;

//     setContextMenu({
//       x: e.clientX,
//       y: e.clientY,
//       line,
//     });
//   };

//   const fieldAccess = useSalesDocument((state) => state.fieldAccess);
//   const { multiBranchEnabled } = useApprovalSettings();
//   const activeDimensions = useActiveDimensions();
//   const dimensionLabels = useDimensionLabels();
//   const columns = [
//     {
//       key: "actions",
//       title: "Actions",
//       width: 80,
//     },

//     {
//       key: "ItemCode",
//       title: "Item Code",
//       width: 180,
//     },

//     {
//       key: "ItemName",
//       title: "Item Description",
//       width: 300,
//     },

//     {
//       key: "Quantity",
//       title: "Qty",
//       width: 100,
//     },
//     {
//       key: "OnHand",
//       title: "Qty In Whs",
//       width: 100,
//     },
//     {
//       key: "Price",
//       title: "Unit Price",
//       width: 120,
//     },

//     {
//       key: "DiscountPercent",
//       title: "Disc %",
//       width: 120,
//     },

//     {
//       key: "TaxCode",
//       title: "Tax Code",
//       width: 140,
//     },

//     {
//       key: "TaxAmount",
//       title: "Tax Amount (LC)",
//       width: 180,
//     },

//     {
//       key: "WarehouseCode",
//       title: "Whs",
//       width: 120,
//     },

//     {
//       key: "BPLid",
//       title: "Branch",
//       width: 90,
//     },

//     {
//       key: "UoMCode",
//       title: "UoM Code",
//       width: 120,
//     },

//     {
//       key: "UoMName",
//       title: "UoM Name",
//       width: 150,
//     },

//     {
//       key: "LineTotal",
//       title: "Line Total",
//       width: 180,
//     },

//     {
//       key: "FreeText",
//       title: "Free Text",
//       width: 220,
//     },

//     {
//       key: "Project",
//       title: "Project",
//       width: 140,
//     },

//     {
//       key: "Freight1Type",
//       title: "Freight 1 Type",
//       width: 180,
//     },

//     {
//       key: "Freight1LCAmount",
//       title: "Freight 1 (LC)",
//       width: 180,
//     },

//     {
//       key: "Freight2Type",
//       title: "Freight 2 Type",
//       width: 180,
//     },

//     {
//       key: "Freight2LCAmount",
//       title: "Freight 2 (LC)",
//       width: 180,
//     },

//     {
//       key: "Freight3Type",
//       title: "Freight 3 Type",
//       width: 180,
//     },

//     {
//       key: "Freight3LCAmount",
//       title: "Freight 3 (LC)",
//       width: 180,
//     },
//     ...activeDimensions.flatMap((n) => [
//       { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
//       { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
//     ]),
//   ].filter((col) => {
//     if (col.key === "actions") return true;
//     if (col.key === "BPLid" && !multiBranchEnabled) return false;
//     return fieldAccess.includes(col.key) && getFieldSettings(config.type, "linesFieds", col.key).visible !== false;
//   });

//   const serviceColumns = [
//     {
//       key: "actions",
//       title: "Actions",
//       width: 80,
//     },
//     {
//       key: "AccountCode",
//       title: "G/L Account",
//       width: 200,
//     },
//     {
//       key: "AccountName",
//       title: "G/L Account Name",
//       width: 200,
//     },

//     {
//       key: "Description",
//       title: "Description",
//       width: 300,
//     },
//  {
//       key: "DiscountPercent",
//       title: "Disc %",
//       width: 120,
//     },

//     {
//       key: "TaxCode",
//       title: "Tax Code",
//       width: 140,
//     },
//      {
//       key: "LineTotal",
//       title: "Line Total",
//       width: 180,
//     },
//     {
//       key: "TaxAmount",
//       title: "Tax Amount (LC)",
//       width: 180,
//     },

//   {
//       key: "Freight1Type",
//       title: "Freight 1 Type",
//       width: 180,
//     },

//     {
//       key: "Freight1LCAmount",
//       title: "Freight 1 (LC)",
//       width: 180,
//     },

//     {
//       key: "Freight2Type",
//       title: "Freight 2 Type",
//       width: 180,
//     },

//     {
//       key: "Freight2LCAmount",
//       title: "Freight 2 (LC)",
//       width: 180,
//     },

//     {
//       key: "Freight3Type",
//       title: "Freight 3 Type",
//       width: 180,
//     },

//     {
//       key: "Freight3LCAmount",
//       title: "Freight 3 (LC)",
//       width: 180,
//     },
//     ...activeDimensions.flatMap((n) => [
//       { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
//       { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
//     ]),
//   ].filter((col) => {
//   if (col.key === "actions") return true;

//   return (
//     fieldAccess.includes(col.key) &&
//     getFieldSettings(
//       config.type,
//       "linesFieds",
//       col.key
//     ).visible !== false
//   );
// });
//   const lineUdfs = useLineUDFs(config.type);
//   const columnsWithUdf = [...columns, ...lineUdfColumns(lineUdfs, fieldAccess)];
//   const serviceColumnsWithUdf = [
//     ...serviceColumns,
//     ...lineUdfColumns(lineUdfs, fieldAccess),
//   ];
//   const isFinancialDoc = isPostedSalesDocType(config.type);

//   const docEntry = watch("DocEntry");
//   const isEditMode = Boolean(docEntry && Number(docEntry) > 0);
//   const isLineUpdateBlocked = isFinancialDoc && isEditMode;

//   return (
//     <div className="grid w-full relative pt-2 overflow-visible">
//       <Tabs
//         value={activeTab}
//         onValueChange={setActiveTab}
//         className="w-full pt-1 overflow-x-auto"
//       >
//         <TabsList
//           className={`grid ${isARInvoice ? "w-[360px] grid-cols-3" : "w-[240px] grid-cols-2"} mb-4 bg-neutral-900 p-1 rounded-lg h-9 border border-neutral-800`}
//         >
//           <TabsTrigger
//             value="content"
//             className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400"
//           >
//             Content
//           </TabsTrigger>

//           <TabsTrigger
//             value="attachments"
//             className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400"
//           >
//             Attachments
//             {attachments.length > 0 && (
//               <span className="ml-1.5 px-1.5 py-0.2 text-[10px] bg-blue-500 text-white rounded-full font-bold">
//                 {attachments.length}
//               </span>
//             )}
//           </TabsTrigger>

//           {isARInvoice && (
//             <TabsTrigger
//               value="accounting"
//               className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400"
//             >
//               Accounting
//             </TabsTrigger>
//           )}
//         </TabsList>

//         <div className="flex items-center gap-3 mb-4">
//           <AppLabel className="text-sm font-semibold">Type</AppLabel>

//           <Select
//             value={documentMode || "items"}
//             disabled={isEditMode}
//             onValueChange={(value) => {
//               const nextMode = value as "items" | "service";
//               if (nextMode !== documentMode && lines.length > 0) {
//                 clearLines();
//               }
//               setDocumentMode(nextMode);
//             }}
//           >
//             <SelectTrigger className="w-48 h-9">
//               <SelectValue placeholder="Select type" />
//             </SelectTrigger>

//             <SelectContent>
//               <SelectItem value="items">Items</SelectItem>

//               <SelectItem value="service">Service</SelectItem>
//             </SelectContent>
//           </Select>
//         </div>
        
        
        














        
        
        
//         <TabsContent
//           value="content"
//           className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 overflow-x-auto"
//         >
//           {documentMode !== "service" ? (
//             <div className="relative overflow-visible">
//               {!isLineUpdateBlocked && !isTableDisabled && (
//                 <div className="absolute -top-6 left-2 z-50">
//                   <TooltipProvider>
//                     <Tooltip>
//                       <TooltipTrigger asChild>
//                         <Button
//                           type="button"
//                           size="icon"
//                           onClick={() => {
//                             if (!selectedCardCode) {
//                               const field =
//                                 document.getElementById("card-code-field");

//                               if (field) {
//                                 field.classList.add("animate-glow-red-blink");

//                                 setTimeout(() => {
//                                   field.classList.remove(
//                                     "animate-glow-red-blink",
//                                   );
//                                 }, 3000);
//                               }

//                               return;
//                             }

//                             setDialogOpen(true);
//                           }}
//                           className="h-9 w-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-all hover:scale-110 active:scale-95 flex items-center justify-center border-2 border-white"
//                         >
//                           <Plus className="h-5 w-5 stroke-[2.5px]" />
//                         </Button>
//                       </TooltipTrigger>

//                       <TooltipContent
//                         side="right"
//                         className="bg-emerald-600 text-white border-emerald-500 font-semibold shadow-[0_0_20px_rgba(16,185,129,0.6)] animate-in fade-in-0 zoom-in-95 duration-300"
//                       >
//                         Add Item
//                       </TooltipContent>
//                     </Tooltip>
//                   </TooltipProvider>
//                 </div>
//               )}

//               <div className="relative border rounded overflow-x-auto" onPaste={handleExcelPaste}>
//                 <div
//                   className={`w-full overflow-x-auto pb-2 ${
//                     isTableDisabled ? "opacity-80" : ""
//                   }`}
//                 >
//                   <ResizableTable
//                     columns={columnsWithUdf}
//                     data={lines}
//                     emptyMessage="No items added yet."
//                     onRowContextMenu={(e, line) =>
//                       handleRowContextMenu(e, line)
//                     }
//                     renderRow={(line, idx) => (
//                       <DocumentLineRow index={idx} line={line}   documentMode={documentMode}
// />
//                     )}
//                     rowClassName={(line) =>
//                       hasInvalidPrice(line)
//                         ? "bg-blue-50 hover:bg-blue-100"
//                         : ""
//                     }
//                   />

//                   {contextMenu && (
//                     <div
//                       className="fixed z-50 bg-white border border-neutral-200/80 shadow-lg rounded-lg w-72 p-1"
//                       style={{
//                         top: contextMenu.y,
//                         left: contextMenu.x,
//                       }}
//                       onMouseLeave={() => setContextMenu(null)}
//                     >
//                       <button
//                         className="cursor-pointer w-full text-left px-3 py-2 hover:bg-neutral-100 rounded text-sm font-semibold flex items-center gap-2 text-neutral-800"
//                         onClick={() => {
//                           const isBatch =
//                             String(
//                               contextMenu.line.ManBtchNum,
//                             ).toLowerCase() === "y" ||
//                             String(
//                               contextMenu.line.ManBtchNum,
//                             ).toLowerCase() === "tyes";

//                           setSelectedLineForModal(contextMenu.line);

//                           if (isBatch) {
//                             setBatchModalOpen(true);
//                           } else {
//                             setSerialModalOpen(true);
//                           }

//                           setContextMenu(null);
//                         }}
//                       >
//                         <FileText className="h-4 w-4" />

//                         <span>
//                           {String(contextMenu.line.ManBtchNum).toLowerCase() ===
//                             "y" ||
//                           String(contextMenu.line.ManBtchNum).toLowerCase() ===
//                             "tyes"
//                             ? "Batch Number Transactions Report"
//                             : "Serial Number Transactions Report"}
//                         </span>
//                       </button>
//                     </div>
//                   )}
//                 </div>
//               </div>
//             </div>
//           ) : (
//             <div className="relative overflow-visible">
//               {!isLineUpdateBlocked && !isTableDisabled && (
//                 <div className="absolute -top-6 left-2 z-50">
//                   <TooltipProvider>
//                     <Tooltip>
//                       <TooltipTrigger asChild>
//                         <Button
//                           type="button"
//                           size="icon"
//                         onClick={() => {
//   if (!selectedCardCode) {
//     const field = document.getElementById("card-code-field");

//     if (field) {
//       field.classList.add("animate-glow-red-blink");

//       setTimeout(() => {
//         field.classList.remove("animate-glow-red-blink");
//       }, 3000);
//     }

//     return;
//   }

//   if (documentMode === "service") {
//     addLine({
//       ItemCode: "",
//       AccountCode: "",
//       AccountName: "",
//       ItemName: "",
//       Description: "",
//       OnHand: 0,
//       Quantity: 1,
//       UnitPrice: 0,
//       DiscountPercent: 0,
//       TaxCode: "",
//       TaxRate: 0,
//       TaxTotal: 0,
//       TaxAmount: 0,
//       LineTotal: 0,
//       PriceAfterVAT: 0,
//       GrossTotal: 0,
//       CostingCode: "",
//       CostingCode2: "",
//       CostingCode3: "",
//       CostingCode4: "",
//       CostingCode5: "",
//       ProjectCode: "",
//       TaxOnly: false,
//       Price: 0,
//     });

//     return;
//   }

//   setDialogOpen(true);
// }}
//                           className="h-9 w-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-all hover:scale-110 active:scale-95 flex items-center justify-center border-2 border-white"
//                         >
//                           <Plus className="h-5 w-5 stroke-[2.5px]" />
//                         </Button>
//                       </TooltipTrigger>

//                       <TooltipContent
//                         side="right"
//                         className="bg-emerald-600 text-white border-emerald-500 font-semibold shadow-[0_0_20px_rgba(16,185,129,0.6)] animate-in fade-in-0 zoom-in-95 duration-300"
//                       >
//                         Add Service
//                       </TooltipContent>
//                     </Tooltip>
//                   </TooltipProvider>
//                 </div>
//               )}

//               <div className="relative border rounded overflow-x-auto">
//                 <div
//                   className={`w-full overflow-x-auto pb-2 ${
//                     isTableDisabled ? "opacity-80" : ""
//                   }`}
//                 >
//                   <ResizableTable
//                     columns={serviceColumnsWithUdf}
//                     data={lines}
//                     emptyMessage="No services added yet."
//                     renderRow={(line, idx) => (
//                       <DocumentLineRow index={idx} line={line}   documentMode={documentMode} />
//                     )}
//                   />

//                   {contextMenu && (
//                     <div
//                       className="fixed z-50 bg-white border border-neutral-200/80 shadow-lg rounded-lg w-72 p-1"
//                       style={{
//                         top: contextMenu.y,
//                         left: contextMenu.x,
//                       }}
//                       onMouseLeave={() => setContextMenu(null)}
//                     >
//                       <button
//                         className="cursor-pointer w-full text-left px-3 py-2 hover:bg-neutral-100 rounded text-sm font-semibold flex items-center gap-2 text-neutral-800"
//                         onClick={() => {
//                           const isBatch =
//                             String(
//                               contextMenu.line.ManBtchNum,
//                             ).toLowerCase() === "y" ||
//                             String(
//                               contextMenu.line.ManBtchNum,
//                             ).toLowerCase() === "tyes";

//                           setSelectedLineForModal(contextMenu.line);

//                           if (isBatch) {
//                             setBatchModalOpen(true);
//                           } else {
//                             setSerialModalOpen(true);
//                           }

//                           setContextMenu(null);
//                         }}
//                       >
//                         <FileText className="h-4 w-4" />

//                         <span>
//                           {String(contextMenu.line.ManBtchNum).toLowerCase() ===
//                             "y" ||
//                           String(contextMenu.line.ManBtchNum).toLowerCase() ===
//                             "tyes"
//                             ? "Batch Number Transactions Report"
//                             : "Serial Number Transactions Report"}
//                         </span>
//                       </button>
//                     </div>
//                   )}
//                 </div>
//               </div>
//             </div>
//           )}
//         </TabsContent>

//         <TabsContent value="attachments" className="overflow-hidden mt-0">
//           <AttachmentsTab
//             attachments={attachments}
//             addAttachment={addAttachment}
//             removeAttachment={removeAttachment}
//             updateAttachment={updateAttachment}
//             isTableDisabled={isTableDisabled}
//           />
//         </TabsContent>

//         {isARInvoice && (
//           <TabsContent
//             value="accounting"
//             className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6"
//           >
//             <div className="w-full space-y-4 border rounded p-4">
//               <div className="flex items-center gap-3">
//                 <AppLabel className="w-40 shrink-0">
//                   Consolidation Type
//                 </AppLabel>
//                 <Select
//                   value={watch("FatherType") || ""}
//                   onValueChange={(val) =>
//                     setValue("FatherType", val, { shouldDirty: true })
//                   }
//                   disabled={isEditMode}
//                 >
//                   <SelectTrigger className="w-64" data-fms-field="FatherType">
//                     <SelectValue placeholder="Select consolidation type" />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value="cPayments_sum">
//                       Payments Consolidation
//                     </SelectItem>
//                     <SelectItem value="cDelivery_sum">
//                       Delivery Consolidation
//                     </SelectItem>
//                   </SelectContent>
//                 </Select>
//               </div>

//               <div className="flex items-center gap-3">
//                 <AppLabel className="w-40 shrink-0">Father Card</AppLabel>
//                 <div
//                   className="flex items-center gap-1 w-64"
//                   data-fms-field="FatherCard"
//                 >
//                   <Input
//                     {...register("FatherCard")}
//                     disabled
//                     className="h-8"
//                     placeholder="Select a business partner"
//                   />
//                   <Button
//                     type="button"
//                     variant="outline"
//                     size="icon"
//                     className="h-8 w-8 shrink-0"
//                     disabled={isEditMode}
//                     onClick={() => setFatherCardModalOpen(true)}
//                   >
//                     <Search className="h-4 w-4" />
//                   </Button>
//                 </div>
//               </div>
//             </div>
//           </TabsContent>
//         )}
//       </Tabs>

//       <BusinessPartnerSelectorDialog
//         open={fatherCardModalOpen}
//         onClose={() => setFatherCardModalOpen(false)}
//         onSelect={(bp: BusinessPartner) => {
//           setValue("FatherCard", bp.CardCode, { shouldDirty: true });
//           setFatherCardModalOpen(false);
//         }}
//         cardType="C"
//       />

//       <ItemSelectorDialog
//         open={dialogOpen}
//         onClose={() => setDialogOpen(false)}
//         onSelectItems={handleOnSelectItems}
//         itemUsage="sales"
//         type={documentMode === "service" ? "service" : "item"}

//       />
//       <BulkResultModal
//         open={excelPasteResultOpen}
//         onClose={() => setExcelPasteResultOpen(false)}
//         title="Excel Paste Results"
//         rows={excelPasteResultRows}
//       />

//       {selectedLineForModal && (
//         <SerialNumberSelectionDialog
//           open={serialModalOpen}
//           onClose={() => {
//             setSerialModalOpen(false);

//             setSelectedLineForModal(null);
//           }}
//           onConfirm={(selections) => {
//             const state = useSalesDocument.getState();

//             if (selections.serials) {
//               Object.entries(selections.serials).forEach(
//                 ([itemCode, serials]) => {
//                   state.setLineSerials(itemCode, serials);
//                 },
//               );

//               toast.success("Serial numbers allocated successfully");
//             }
//           }}
//           lines={lines}
//           initialItemCode={selectedLineForModal.ItemCode}
//         />
//       )}

//       {selectedLineForModal && (
//         <BatchNumberSelectionDialog
//           open={batchModalOpen}
//           onClose={() => {
//             setBatchModalOpen(false);

//             setSelectedLineForModal(null);
//           }}
//           onConfirm={(selections) => {
//             const state = useSalesDocument.getState();

//             if (selections.batches) {
//               Object.entries(selections.batches).forEach(
//                 ([itemCode, batches]) => {
//                   state.setLineBatches(itemCode, batches);
//                 },
//               );

//               toast.success("Batch numbers allocated successfully");
//             }
//           }}
//           lines={lines}
//           initialItemCode={selectedLineForModal.ItemCode}
//         />
//       )}
//     </div>
//   );
// }




//////////////////    OLD CODE ABOVE   ///////////////////////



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
import { Plus, FileText, Search } from "lucide-react";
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
import { costingCodeField, cogsCostingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";
import {
  // FileText,
  Paperclip,
  // Plus,
  // Search,
} from "lucide-react";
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
    const price = getCustomerPrice(item.Prices || []);

    const targetTaxCode =
      item.VatGourpSa ||
      item.VatGroupSa ||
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
        item.MeasureUnit ||
        getUoMName(uomVal) ||
        "",

      ManSerNum: item.ManSerNum,
      ManBtchNum: item.ManBtchNum,
      QtyInWhs: qtyInWhs,
    });
  });

  setDialogOpen(false);
};

  // Paste tab-separated rows copied from Excel straight into the line table:
  // ItemCode <tab> Quantity <tab> Price <tab> DiscountPercent <tab> WarehouseCode.
  // Reuses the same item-line construction as handleOnSelectItems so pasted
  // lines come out identical to manually-added ones (tax, branch, UoM, etc.).
  const handleExcelPaste = async (e: React.ClipboardEvent) => {
    if (documentMode === "service") return;
    if (!customer?.CardCode) {
      e.preventDefault();
      toast.error("Please select a customer first.");
      return;
    }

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

    // Bulk-fetch all item codes in chunked requests (not one request per
    // row), then commit every resulting line in a single store update —
    // keeps this responsive for pastes from a handful of rows up to tens of
    // thousands.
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

      const price = row.pastedPrice || getCustomerPrice(item.Prices || []);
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
        MeasureUnit: item.MeasureUnit || getUoMName(uomVal) || "",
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

  const fieldAccess = useSalesDocument((state) => state.fieldAccess);
  const { multiBranchEnabled } = useApprovalSettings();
  const activeDimensions = useActiveDimensions();
  const dimensionLabels = useDimensionLabels();
  const columns = [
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
      key: "Price",
      title: "Unit Price",
      width: 120,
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
      key: "Freight3Type",
      title: "Freight 3 Type",
      width: 180,
    },

    {
      key: "Freight3LCAmount",
      title: "Freight 3 (LC)",
      width: 180,
    },
    ...activeDimensions.flatMap((n) => [
      { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
      { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
    ]),
  ].filter((col) => {
    if (col.key === "actions") return true;
    if (col.key === "BPLid" && !multiBranchEnabled) return false;
    return fieldAccess.includes(col.key) && getFieldSettings(config.type, "linesFieds", col.key).visible !== false;
  });

  const serviceColumns = [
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
      key: "TaxAmount",
      title: "Tax Amount (LC)",
      width: 180,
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
      key: "Freight3Type",
      title: "Freight 3 Type",
      width: 180,
    },

    {
      key: "Freight3LCAmount",
      title: "Freight 3 (LC)",
      width: 180,
    },
    ...activeDimensions.flatMap((n) => [
      { key: costingCodeField(n), title: distributionFieldTitle(n, false, dimensionLabels[n]), width: 180 },
      { key: cogsCostingCodeField(n), title: distributionFieldTitle(n, true, dimensionLabels[n]), width: 180 },
    ]),
  ].filter((col) => {
  if (col.key === "actions") return true;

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

    {isARInvoice && (
      <TabButton
        active={activeTab === "accounting"}
        onClick={() => setActiveTab("accounting")}
        icon={FileText}
        label="ACCOUNTING"
      />
    )}
  </div>

  {/* ==================== DOCUMENT TYPE ==================== */}
  <div className="flex items-center gap-3 mt-3 mb-3">
    <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
      Type
    </AppLabel>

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
      <SelectTrigger className="w-48 !h-7 py-0 text-xs">
        <SelectValue placeholder="Select type" />
      </SelectTrigger>

      <SelectContent>
        <SelectItem value="items">Items</SelectItem>
        <SelectItem value="service">Service</SelectItem>
      </SelectContent>
    </Select>
  </div>

  {/* ==================== CONTENT TAB ==================== */}
  {activeTab === "content" && (
    <div className="relative w-full min-w-0 pt-6">

      {/* ADD ITEM / ADD SERVICE BUTTON */}
      {!isLineUpdateBlocked && !isTableDisabled && (
        <div className="absolute -top-1 left-2 z-30">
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
                        TaxCode: "",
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
                "
              >
                {documentMode === "service"
                  ? "Add Service"
                  : "Add Item"}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      {/* ==================== TABLE ==================== */}
      <div className="relative w-full min-w-0 overflow-hidden rounded-md border border-slate-300 bg-white shadow-sm">

        {/* TABLE SCROLL CONTAINER */}
        <div
          className={`
            w-full min-w-0
            overflow-auto
            overscroll-contain
            ${isTableDisabled ? "opacity-80" : ""}
          `}
          style={{
            height: "220px",
            scrollbarWidth: "thin",
            scrollbarColor: "#94a3b8 #f1f5f9",
          }}
          onPaste={
            documentMode !== "service"
              ? handleExcelPaste
              : undefined
          }
        >
         
<div className="w-full min-w-0">
  <ResizableTable
    columns={
      documentMode === "service"
        ? serviceColumnsWithUdf
        : columnsWithUdf
    }
    data={lines}
    emptyMessage={
      documentMode === "service"
        ? "No services added yet."
        : "No items added yet."
    }
    onRowContextMenu={(e, line) =>
      handleRowContextMenu(e, line)
    }
    renderRow={(line, idx) => (
      <DocumentLineRow
        index={idx}
        line={line}
        documentMode={documentMode}
      />
    )}
    rowClassName={(line) =>
      hasInvalidPrice(line)
        ? "bg-amber-50 hover:bg-amber-100"
        : ""
    }
  />
</div>




          
        </div>

        {/* ==================== CONTEXT MENU ==================== */}
        {contextMenu && (
          <div
            className="
              fixed z-[100]
              w-[min(18rem,calc(100vw-1.5rem))]
              overflow-hidden
              rounded-md
              border border-slate-200
              bg-white
              p-1
              shadow-xl
            "
            style={{
              top: contextMenu.y,
              left: contextMenu.x,
            }}
            onMouseLeave={() => setContextMenu(null)}
          >
            <button
              type="button"
              className="
                flex w-full items-start gap-2.5
                rounded-sm
                px-3 py-2.5
                text-left
                text-xs font-medium
                text-slate-700
                transition-colors
                hover:bg-[#EDF5FC]
                hover:text-[#0070B1]
              "
              onClick={() => {
                const isBatch = ["y", "tyes"].includes(
                  String(
                    contextMenu.line.ManBtchNum
                  ).toLowerCase()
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
                  String(
                    contextMenu.line.ManBtchNum
                  ).toLowerCase()
                )
                  ? "Batch Number Transactions Report"
                  : "Serial Number Transactions Report"}
              </span>
            </button>
          </div>
        )}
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
          isTableDisabled={isTableDisabled}
        />
      </CardContent>
    </Card>
  )}

  {/* ==================== ACCOUNTING TAB ==================== */}
  {activeTab === "accounting" && isARInvoice && (
    <div className="mt-3 w-full space-y-4 rounded-md border border-slate-200 bg-white p-4">

      {/* CONSOLIDATION TYPE */}
      <div className="flex items-center gap-3">
        <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
          Consolidation Type
        </AppLabel>

        <Select
          value={watch("FatherType") || ""}
          onValueChange={(value) =>
            setValue("FatherType", value, {
              shouldDirty: true,
            })
          }
          disabled={isEditMode}
        >
          <SelectTrigger
            className="w-48 !h-7 py-0 text-xs"
            data-fms-field="FatherType"
          >
            <SelectValue placeholder="Select type" />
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

      {/* FATHER CARD */}
      <div className="flex items-center gap-3">
        <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
          Father Card
        </AppLabel>

        <div
          className="flex w-48 items-center gap-1"
          data-fms-field="FatherCard"
        >
          <Input
            {...register("FatherCard")}
            disabled
            className="h-7 min-w-0 text-xs"
            placeholder="Select business partner"
          />

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 shrink-0"
            disabled={isEditMode}
            onClick={() => setFatherCardModalOpen(true)}
          >
            <Search className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )}

  {/* ==================== BUSINESS PARTNER DIALOG ==================== */}
  <BusinessPartnerSelectorDialog
    open={fatherCardModalOpen}
    onClose={() => setFatherCardModalOpen(false)}
    onSelect={(bp: BusinessPartner) => {
      setValue("FatherCard", bp.CardCode, {
        shouldDirty: true,
      });

      setFatherCardModalOpen(false);
    }}
    cardType="C"
  />

  {/* ==================== ITEM SELECTOR DIALOG ==================== */}
  <ItemSelectorDialog
    open={dialogOpen}
    onClose={() => setDialogOpen(false)}
    onSelectItems={handleOnSelectItems}
    itemUsage="sales"
    type={documentMode === "service" ? "service" : "item"}
  />

  {/* ==================== EXCEL PASTE RESULTS ==================== */}
  <BulkResultModal
    open={excelPasteResultOpen}
    onClose={() => setExcelPasteResultOpen(false)}
    title="Excel Paste Results"
    rows={excelPasteResultRows}
  />

  {/* ==================== SERIAL NUMBER DIALOG ==================== */}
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

          toast.success(
            "Serial numbers allocated successfully"
          );
        }
      }}
      lines={lines}
      initialItemCode={selectedLineForModal.ItemCode}
    />
  )}

  {/* ==================== BATCH NUMBER DIALOG ==================== */}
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

          toast.success(
            "Batch numbers allocated successfully"
          );
        }
      }}
      lines={lines}
      initialItemCode={selectedLineForModal.ItemCode}
    />
  )}
</div>
 
  );
}
