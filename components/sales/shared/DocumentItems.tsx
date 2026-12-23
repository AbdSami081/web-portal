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
// import { useSalesDocConfig } from "./SalesDocumentLayout";
// import { FileText, Paperclip, Plus, Search } from "lucide-react";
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
// import { cn } from "@/lib/utils";



// type TabButtonProps = {
//   active: boolean;
//   onClick: () => void;
//   icon: React.ComponentType<{ className?: string }>;
//   label: string;
//   count?: number;
//   id: string;
//   controls: string;
// };

// const sapFieldClasses =
//   "rounded-[3px] border border-[#89939C] bg-[#D0D3D6] px-[5px] py-[2px] font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)] focus:border-[#536575] focus-visible:border-[#536575] focus-visible:ring-0 disabled:bg-[#B8BEC4] disabled:opacity-100";

// function TabButton({
//   active,
//   onClick,
//   icon: Icon,
//   label,
//   count,
//   id,
//   controls,
// }: TabButtonProps) {
//   return (
//     <button
//       type="button"
//       onClick={onClick}
//       role="tab"
//       id={id}
//       aria-controls={controls}
//       aria-selected={active}
//       tabIndex={active ? 0 : -1}
//       className={cn(
//         "relative -mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
//         active
//           ? "border-[#1f3a52] bg-[#1f3a52] text-white"
//           : "border-transparent bg-[#121f2c] text-slate-200 hover:bg-[#121f2c]"
//       )}
//     >
//       <Icon className="h-4 w-4" />
//       <span>{label}</span>
//       {typeof count === "number" && count > 0 && (
//         <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
//           {count}
//         </span>
//       )}
//     </button>
//   );
// }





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
//     (state) => state.documentMode
//   );

//   const setDocumentMode = useSalesDocument(
//     (state) => state.setDocumentMode
//   );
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

//   const handleOnSelectItems = (items: Item[]) => {
//     if (documentMode === "service") {
//       items.forEach((service: any) => {
//         const accountCode =
//           service.Code ||
//           service.VisCode ||
//           service.AccountCode ||
//           service.ItemCode ||
//           "";

//         const accountName =
//           service.Name ||
//           service.AccountName ||
//           service.ItemName ||
//           "";

//         const description =
//           service.Description ||
//           service.ItemDescription ||
//           service.Name ||
//           service.ItemName ||
//           "";

//         const price = Number(
//           service.Price ||
//           service.UnitPrice ||
//           service.Amount ||
//           0
//         );

//         const targetTaxCode =
//           service.VatGroupSa ||
//           service.VatGourpSa ||
//           service.TaxCode ||
//           "";

//         const selectedTax = freightsWithCharges.find(
//           (t) => t.Code === targetTaxCode
//         );

//         const taxRate = Number(
//           service.TaxRate ||
//           selectedTax?.Rate ||
//           0
//         );

//         addLine({
//           ItemCode: accountCode,
//           AccountCode: accountCode,
//           AccountName: accountName,
//           Description: description,

//           Quantity: 0,
//           OnHand: 0,

//           Price: 0,
//           DiscountPercent: Number(
//             service.DiscountPercent ||
//             service.Discount ||
//             0
//           ),

//           TaxCode: targetTaxCode,
//           TaxRate: taxRate,
//           TaxAmount: 0,
//           LineTotal: 0,

//           Freight1Type: "",
//           Freight1LCAmount: 0,
//           Freight1TaxGroup: "",

//           Freight2Type: "",
//           Freight2LCAmount: 0,
//           Freight2TaxGroup: "",

//           Freight3Type: "",
//           Freight3LCAmount: 0,
//           Freight3TaxGroup: "",
//         });
//       });

//       setDialogOpen(false);
//       return;
//     }

//     items.forEach((item: Item) => {
//       const price = getCustomerPrice(item.Prices || []);

//       const targetTaxCode =
//         item.VatGourpSa ||
//         item.VatGroupSa ||
//         "";

//       const selectedTax = freightsWithCharges.find(
//         (t) => t.Code === targetTaxCode
//       );

//       const taxRate = Number(selectedTax?.Rate || 0);

//       const defaultWhsLine =
//         item.DefaultWhse || firstWhs;

//       const qtyInWhs = item.QtyInWhs || [];

//       const whRecord = qtyInWhs.find(
//         (w: any) =>
//           (w.WarehouseCode || w.warehouseCode) ===
//           defaultWhsLine
//       );

//       const initialOnHand = whRecord
//         ? whRecord.Qty ?? whRecord.qty ?? 0
//         : 0;

//       const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";

//       addLine({
//         ItemCode: item.ItemCode,
//         ItemName:
//           item.ItemName ||
//           item.ItemDescription ||
//           "",

//         Quantity: 1,
//         OnHand: initialOnHand,
//         Price: price,

//         TaxCode: targetTaxCode,
//         TaxRate: taxRate,

//         WarehouseCode: defaultWhsLine,

//         BPLid: resolveBranchForWarehouse(
//           defaultWhsLine,
//           warehouses
//         ),

//         UoMCode: uomVal,
//         UgpEntry: item.UgpEntry,

//         MeasureUnit:
//           item.MeasureUnit ||
//           getUoMName(uomVal) ||
//           "",

//         ManSerNum: item.ManSerNum,
//         ManBtchNum: item.ManBtchNum,
//         QtyInWhs: qtyInWhs,
//       });
//     });

//     setDialogOpen(false);
//   };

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
//       key: "LineTotal",
//       title: "Line Total",
//       width: 180,
//     },
//     {
//       key: "TaxAmount",
//       title: "Tax Amount (LC)",
//       width: 180,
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

//     return (
//       fieldAccess.includes(col.key) &&
//       getFieldSettings(
//         config.type,
//         "linesFieds",
//         col.key
//       ).visible !== false
//     );
//   });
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

//   const handleAddRow = () => {
//     if (!selectedCardCode) {
//       const field = document.getElementById("card-code-field");

//       if (field) {
//         field.classList.add("animate-glow-red-blink");
//         setTimeout(() => {
//           field.classList.remove("animate-glow-red-blink");
//         }, 3000);
//       }

//       return;
//     }

//     if (documentMode === "service") {
//       addLine({
//         ItemCode: "",
//         AccountCode: "",
//         AccountName: "",
//         ItemName: "",
//         Description: "",
//         OnHand: 0,
//         Quantity: 1,
//         UnitPrice: 0,
//         DiscountPercent: 0,
//         TaxCode: "",
//         TaxRate: 0,
//         TaxTotal: 0,
//         TaxAmount: 0,
//         LineTotal: 0,
//         PriceAfterVAT: 0,
//         GrossTotal: 0,
//         CostingCode: "",
//         CostingCode2: "",
//         CostingCode3: "",
//         CostingCode4: "",
//         CostingCode5: "",
//         ProjectCode: "",
//         TaxOnly: false,
//         Price: 0,
//       });

//       return;
//     }

//     setDialogOpen(true);
//   };

//   return (

//     <div className="relative flex w-full min-w-0 flex-col overflow-visible pt-2 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">

//       {/* ==================== TABS ==================== */}
//       <div className="w-full">
//         <div
//           role="tablist"
//           aria-label="Document sections"
//           className="flex items-center gap-1 border-b border-border"
//         >
//           <TabButton
//             active={activeTab === "content"}
//             onClick={() => setActiveTab("content")}
//             icon={FileText}
//             label="CONTENT"
//             id="document-content-tab"
//             controls="document-content-panel"
//           />

//           <TabButton
//             active={activeTab === "logistics"}
//             onClick={() => setActiveTab("logistics")}
//             icon={FileText}
//             label="LOGISTICS"
//             id="document-logistics-tab"
//             controls="document-logistics-panel"
//           />

//           {isARInvoice && (
//             <TabButton
//               active={activeTab === "accounting"}
//               onClick={() => setActiveTab("accounting")}
//               icon={FileText}
//               label="ACCOUNTING"
//               id="document-accounting-tab"
//               controls="document-accounting-panel"
//             />
//           )}

//           <TabButton
//             active={activeTab === "attachments"}
//             onClick={() => setActiveTab("attachments")}
//             icon={Paperclip}
//             label="ATTACHMENTS"
//             count={attachments.length}
//             id="document-attachments-tab"
//             controls="document-attachments-panel"
//           />
//         </div>

//         {/* ==================== CONTENT TAB ==================== */}
//         {activeTab === "content" && (
//           <div
//             role="tabpanel"
//             id="document-content-panel"
//             aria-labelledby="document-content-tab"
//             tabIndex={0}
//             className="min-h-[70px] w-full min-w-0 max-w-full overflow-hidden rounded-b-[3px] rounded-tr-[3px] border border-[#9ca3af] p-3"
//           >
//             {/* ==================== DOCUMENT TYPE ==================== */}
//             <div className="mb-2 mt-2 flex w-full min-w-0 flex-wrap items-center justify-between gap-2">
//               <div className="flex min-w-0 flex-wrap items-center gap-2">
//                 <AppLabel className="w-auto shrink-0 px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Item/Service Type
//                 </AppLabel>

//                 <Select
//                   value={documentMode || "items"}
//                   disabled={isEditMode}
//                   onValueChange={(value) => {
//                     const nextMode = value as "items" | "service";

//                     if (nextMode !== documentMode && lines.length > 0) {
//                       clearLines();
//                     }

//                     setDocumentMode(nextMode);
//                   }}
//                 >
//                   <SelectTrigger className="!h-7 w-40 max-w-[45vw] rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100">
//                     <SelectValue placeholder="Select type" />
//                   </SelectTrigger>

//                   <SelectContent>
//                     <SelectItem value="items">Items</SelectItem>
//                     <SelectItem value="service">Service</SelectItem>
//                   </SelectContent>
//                 </Select>
//               </div>

//               <div className="flex min-w-0 flex-wrap items-center gap-2">
//                 <div className="flex min-w-0 flex-wrap items-center gap-2">
//                   <AppLabel className="w-auto shrink-0 px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                     Summary Type
//                   </AppLabel>
//                   <Select value="none">
//                     <SelectTrigger className="!h-7 w-32 max-w-[35vw] rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100">
//                       <SelectValue />
//                     </SelectTrigger>
//                     <SelectContent>
//                       <SelectItem value="none">No Summary</SelectItem>
//                     </SelectContent>
//                   </Select>
//                 </div>

//               </div>
//             </div>

//             <div className="relative w-full min-w-0 max-w-full">

//               {/* ==================== TABLE ==================== */}
//               {!isLineUpdateBlocked && !isTableDisabled && (
//                 <div className="absolute -top-3 left-2 z-50">
//                   <TooltipProvider>
//                     <Tooltip>
//                       <TooltipTrigger asChild>
//                         <Button
//                           type="button"
//                           size="icon"
//                           onClick={handleAddRow}
//                           className="h-8 w-8 rounded-full border-2 border-white bg-emerald-600 text-white shadow-sm transition-all hover:scale-110 hover:bg-emerald-700 active:scale-95"
//                         >
//                           <Plus className="h-4 w-4 stroke-[2.5px]" />
//                         </Button>
//                       </TooltipTrigger>
//                       <TooltipContent
//                         side="right"
//                         className="z-[100] border-emerald-500 bg-emerald-600 font-semibold text-white"
//                       >
//                         {documentMode === "service" ? "Add Service" : "Add Item"}
//                       </TooltipContent>
//                     </Tooltip>
//                   </TooltipProvider>
//                 </div>
//               )}

//               <div className="relative w-full min-w-0 overflow-hidden rounded-md border border-[#CBD4DC] shadow-sm">

//                 {/* TABLE SCROLL CONTAINER */}
//                 <div
//                   className={cn(
//                     "w-full min-w-0 max-w-full overflow-x-auto overflow-y-auto overscroll-contain",
//                     isTableDisabled ? "opacity-80" : ""
//                   )}
//                   style={{
//                     height: "220px",
//                     scrollbarWidth: "thin",
//                     scrollbarColor: "#94a3b8 #f1f5f9",
//                   }}
//                   onPaste={
//                     documentMode !== "service"
//                       ? handleExcelPaste
//                       : undefined
//                   }
//                 >

//                   <div className="w-max min-w-full [&_.resizable-table]:!max-w-none [&_.resizable-table]:!bg-transparent [&_table]:!table-fixed [&_table]:!border-collapse [&_thead]:!overflow-hidden [&_thead]:!bg-[#2F4F67] [&_thead_tr]:!h-6 [&_thead_tr]:!box-border [&_thead_tr]:!bg-[#2F4F67] [&_thead_tr]:hover:!bg-[#2F4F67] [&_tbody]:!overflow-hidden [&_tbody]:!bg-transparent [&_tbody_tr]:!h-6 [&_tbody_tr]:!box-border [&_tbody_tr]:!bg-transparent [&_tbody_tr]:hover:!bg-transparent [&_tbody_tr]:even:!bg-transparent [&_tbody_tr]:even:hover:!bg-transparent [&_th]:!h-6 [&_th]:!max-w-0 [&_th]:!box-border [&_th]:!align-middle [&_th]:!bg-[#2F4F67] [&_th]:!px-2 [&_th]:!py-0 [&_th]:!text-white [&_td]:!h-6 [&_td]:!max-w-0 [&_td]:!box-border [&_td]:!align-middle [&_td]:!bg-transparent [&_td]:!px-2 [&_td]:!py-0 [&_td]:!text-[#171E26] [&_td]:!whitespace-nowrap [&_td]:!overflow-hidden [&_td]:!text-ellipsis">
//                     <ResizableTable
//                       columns={
//                         documentMode === "service"
//                           ? serviceColumnsWithUdf
//                           : columnsWithUdf
//                       }
//                       data={lines}
//                       emptyMessage={
//                         documentMode === "service"
//                           ? "No services added yet."
//                           : "No items added yet."
//                       }
//                       onRowContextMenu={(e, line) =>
//                         handleRowContextMenu(e, line)
//                       }
//                       renderRow={(line, idx) => (
//                         <DocumentLineRow
//                           index={idx}
//                           line={line}
//                           documentMode={documentMode}
//                         />
//                       )}
//                       rowClassName={(line) =>
//                         hasInvalidPrice(line)
//                           ? "bg-amber-50 hover:bg-amber-100"
//                           : ""
//                       }
//                     />
//                   </div>





//                 </div>

//                 {/* ==================== CONTEXT MENU ==================== */}
//                 {contextMenu && (
//                   <div
//                     className="
//               fixed z-[100]
//               w-[min(18rem,calc(100vw-1.5rem))]
//               overflow-hidden
//               rounded-md
//               border border-slate-200
//               bg-white
//               p-1
//               shadow-xl
//             "
//                     style={{
//                       top: contextMenu.y,
//                       left: contextMenu.x,
//                     }}
//                     onMouseLeave={() => setContextMenu(null)}
//                   >
//                     <button
//                       type="button"
//                       className="
//                 flex w-full items-start gap-2.5
//                 rounded-sm
//                 px-3 py-2.5
//                 text-left
//                 text-xs font-medium
//                 text-slate-700
//                 transition-colors
//                 hover:bg-[#EDF5FC]
//                 hover:text-[#0070B1]
//               "
//                       onClick={() => {
//                         const isBatch = ["y", "tyes"].includes(
//                           String(
//                             contextMenu.line.ManBtchNum
//                           ).toLowerCase()
//                         );

//                         setSelectedLineForModal(contextMenu.line);

//                         if (isBatch) {
//                           setBatchModalOpen(true);
//                         } else {
//                           setSerialModalOpen(true);
//                         }

//                         setContextMenu(null);
//                       }}
//                     >
//                       <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0070B1]" />

//                       <span className="leading-5">
//                         {["y", "tyes"].includes(
//                           String(
//                             contextMenu.line.ManBtchNum
//                           ).toLowerCase()
//                         )
//                           ? "Batch Number Transactions Report"
//                           : "Serial Number Transactions Report"}
//                       </span>
//                     </button>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </div>
//         )}

//         {/* ==================== LOGISTICS TAB ==================== */}
//         {activeTab === "logistics" && (
//           <div
//             role="tabpanel"
//             id="document-logistics-panel"
//             aria-labelledby="document-logistics-tab"
//             tabIndex={0}
//             className="min-h-[70px] w-full min-w-0 max-w-full overflow-hidden rounded-b-[3px] rounded-tr-[3px] border border-[#9ca3af] p-4"
//           >
//             <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
//               <div className="grid min-w-0 grid-cols-[minmax(0,145px)_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
//                 <AppLabel className="px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Sales Employee
//                 </AppLabel>
//                 <Select value="-1">
//                   <SelectTrigger className="!h-7 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100">
//                     <SelectValue placeholder="-Select-" />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value="-1">-Select-</SelectItem>
//                   </SelectContent>
//                 </Select>

//                 <AppLabel className="px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Owner
//                 </AppLabel>
//                 <Select value="-1">
//                   <SelectTrigger className="!h-7 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100">
//                     <SelectValue placeholder="-Select-" />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value="-1">-Select-</SelectItem>
//                   </SelectContent>
//                 </Select>

//                 <AppLabel className="px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Surgery Date
//                 </AppLabel>
//                 <Input className={cn(sapFieldClasses, "h-[21px]")} type="date" />

//                 <AppLabel className="px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Surgery Time
//                 </AppLabel>
//                 <Input className={cn(sapFieldClasses, "h-[21px]")} type="time" />

//                 <AppLabel className="px-0 text-xs font-semibold text-slate-700">
//                   Ref. No
//                 </AppLabel>
//                 <Input className={cn(sapFieldClasses, "h-[21px]")} />
//               </div>

//               <div className="grid min-w-0 grid-cols-[minmax(0,145px)_minmax(0,1fr)] items-start gap-x-3 gap-y-2">
//                 <AppLabel className="px-0 text-xs font-semibold text-slate-700">
//                   Consumption
//                 </AppLabel>
//                 <Input className={cn(sapFieldClasses, "h-[21px]")} />

//                 <AppLabel className="px-0 text-xs font-semibold text-slate-700">
//                   Consumption Remarks
//                 </AppLabel>
//                 <textarea
//                   className={cn(sapFieldClasses, "min-h-[84px]")}
//                 />

//                 <AppLabel className="px-0 text-xs font-semibold text-slate-700">
//                   Department
//                 </AppLabel>
//                 <Select value="-1">
//                   <SelectTrigger className="!h-7 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100">
//                     <SelectValue placeholder="-Select-" />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value="-1">-Select-</SelectItem>
//                   </SelectContent>
//                 </Select>

//                 <AppLabel className="px-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Remarks
//                 </AppLabel>
//                 <textarea
//                   className={cn(sapFieldClasses, "min-h-[84px]")}
//                 />
//               </div>
//             </div>
//           </div>
//         )}

//         {/* ==================== ATTACHMENTS TAB ==================== */}
//         {activeTab === "attachments" && (
//           <div
//             role="tabpanel"
//             id="document-attachments-panel"
//             aria-labelledby="document-attachments-tab"
//             tabIndex={0}
//             className="min-h-[70px] rounded-b-[3px] rounded-tr-[3px] border border-[#9ca3af] p-3"
//           >
//             <AttachmentsTab
//               attachments={attachments}
//               addAttachment={addAttachment}
//               removeAttachment={removeAttachment}
//               updateAttachment={updateAttachment}
//               isTableDisabled={isTableDisabled}
//             />
//           </div>
//         )}

//         {/* ==================== ACCOUNTING TAB ==================== */}
//         {activeTab === "accounting" && isARInvoice && (
//           <div
//             role="tabpanel"
//             id="document-accounting-panel"
//             aria-labelledby="document-accounting-tab"
//             tabIndex={0}
//             className="min-h-[70px] w-full space-y-4 rounded-b-[3px] rounded-tr-[3px] border border-[#9ca3af] p-4"
//           >

//             {/* CONSOLIDATION TYPE */}
//             <div className="flex items-center gap-3">
//               <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                 Consolidation Type
//               </AppLabel>

//               <Select
//                 value={watch("FatherType") || ""}
//                 onValueChange={(value) =>
//                   setValue("FatherType", value, {
//                     shouldDirty: true,
//                   })
//                 }
//                 disabled={isEditMode}
//               >
//                 <SelectTrigger
//                   className="!h-7 w-48 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100"
//                   data-fms-field="FatherType"
//                 >
//                   <SelectValue placeholder="Select type" />
//                 </SelectTrigger>

//                 <SelectContent>
//                   <SelectItem value="cPayments_sum">
//                     Payments Consolidation
//                   </SelectItem>

//                   <SelectItem value="cDelivery_sum">
//                     Delivery Consolidation
//                   </SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>

//             {/* FATHER CARD */}
//             <div className="flex items-center gap-3">
//               <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                 Father Card
//               </AppLabel>

//               <div
//                 className="flex w-48 items-center gap-1"
//                 data-fms-field="FatherCard"
//               >
//                 <Input
//                   {...register("FatherCard")}
//                   disabled
//                   className={cn(sapFieldClasses, "h-[21px] min-w-0")}
//                   placeholder="Select business partner"
//                 />

//                 <Button
//                   type="button"
//                   variant="outline"
//                   size="icon"
//                   className="h-7 w-7 shrink-0"
//                   disabled={isEditMode}
//                   onClick={() => setFatherCardModalOpen(true)}
//                 >
//                   <Search className="h-3.5 w-3.5" />
//                 </Button>
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
































//       {/* ==================== BUSINESS PARTNER DIALOG ==================== */}
//       <BusinessPartnerSelectorDialog
//         open={fatherCardModalOpen}
//         onClose={() => setFatherCardModalOpen(false)}
//         onSelect={(bp: BusinessPartner) => {
//           setValue("FatherCard", bp.CardCode, {
//             shouldDirty: true,
//           });

//           setFatherCardModalOpen(false);
//         }}
//         cardType="C"
//       />

//       {/* ==================== ITEM SELECTOR DIALOG ==================== */}
//       <ItemSelectorDialog
//         open={dialogOpen}
//         onClose={() => setDialogOpen(false)}
//         onSelectItems={handleOnSelectItems}
//         itemUsage="sales"
//         type={documentMode === "service" ? "service" : "item"}
//       />

//       {/* ==================== EXCEL PASTE RESULTS ==================== */}
//       <BulkResultModal
//         open={excelPasteResultOpen}
//         onClose={() => setExcelPasteResultOpen(false)}
//         title="Excel Paste Results"
//         rows={excelPasteResultRows}
//       />

//       {/* ==================== SERIAL NUMBER DIALOG ==================== */}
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
//                 }
//               );

//               toast.success(
//                 "Serial numbers allocated successfully"
//               );
//             }
//           }}
//           lines={lines}
//           initialItemCode={selectedLineForModal.ItemCode}
//         />
//       )}

//       {/* ==================== BATCH NUMBER DIALOG ==================== */}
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
//                 }
//               );

//               toast.success(
//                 "Batch numbers allocated successfully"
//               );
//             }
//           }}
//           lines={lines}
//           initialItemCode={selectedLineForModal.ItemCode}
//         />
//       )}
//     </div>

//   );
// }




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
// import { useSalesDocConfig } from "./SalesDocumentLayout";
// import { FileText, Plus, Search } from "lucide-react";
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
// import { cn } from "@/lib/utils";
// import {
//   Tooltip,
//   TooltipContent,
//   TooltipProvider,
//   TooltipTrigger,
// } from "@/components/ui/tooltip";




// // type TabButtonProps = {
// //   active: boolean;
// //   onClick: () => void;
// //   label: string;
// //   id: string;
// //   controls: string;
// //   count?: number;
// // };

// // SAP B1 jaisi shape: left side slanted, top corners halki rounded
// const TAB_PATH = "M0 24 L8 3 Q9 1 12 1 L154 1 Q157 1 157.5 4 L159.5 24";

// function TabButton({
//   active,
//   onClick,
//   label,
//   id,
//   controls,
//   count,
// }: TabButtonProps) {
//   return (
//     <button
//       type="button"
//       role="tab"
//       id={id}
//       aria-selected={active}
//       aria-controls={controls}
//       onClick={onClick}
//       className={cn(
//         "group relative flex min-w-0 max-w-[160px] flex-1 items-center justify-center px-0 outline-none",
//         "font-[Arial,Tahoma,sans-serif] text-[12px] leading-[18px]",
//         active ? "text-[#171E26]" : "text-[#4B5563]",
//         // active tab thora ooncha aur neeche se panel ke sath juda hua
//         active ? "z-10 h-6" : "h-[22px] border-b border-[#808588]"
//       )}
//     >
//       <svg
//         aria-hidden="true"
//         viewBox="0 0 160 24"
//         preserveAspectRatio="none"
//         className="absolute inset-0 h-full w-full overflow-visible"
//       >
//         <path
//           d={TAB_PATH}
//           fill="transparent"
//           stroke="#808588"
//           strokeWidth="1"
//           vectorEffect="non-scaling-stroke"
//         />
//       </svg>

//       <span className="relative flex h-full min-w-0 items-center justify-center gap-1 px-4 py-[1px]">
//         <span className="truncate group-focus-visible:underline">{label}</span>
//         {!!count && <span className="relative shrink-0">({count})</span>}
//       </span>
//     </button>
//   );
// }
















// type TabButtonProps = {
//   active: boolean;
//   onClick: () => void;
//   label: string;
//   count?: number;
//   id: string;
//   controls: string;
// };

// const sapFieldClasses =
//   "rounded-[3px] border border-[#89939C] bg-[#D0D3D6] px-[5px] py-[2px] font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)] focus:border-[#536575] focus-visible:border-[#536575] focus-visible:ring-0 disabled:bg-[#B8BEC4] disabled:opacity-100";





// export function ReplicaDocumentItems() {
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
//     (state) => state.documentMode
//   );

//   const setDocumentMode = useSalesDocument(
//     (state) => state.setDocumentMode
//   );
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

//   const handleOnSelectItems = (items: Item[]) => {
//     if (documentMode === "service") {
//       items.forEach((service: any) => {
//         const accountCode =
//           service.Code ||
//           service.VisCode ||
//           service.AccountCode ||
//           service.ItemCode ||
//           "";

//         const accountName =
//           service.Name ||
//           service.AccountName ||
//           service.ItemName ||
//           "";

//         const description =
//           service.Description ||
//           service.ItemDescription ||
//           service.Name ||
//           service.ItemName ||
//           "";

//         const price = Number(
//           service.Price ||
//           service.UnitPrice ||
//           service.Amount ||
//           0
//         );

//         const targetTaxCode =
//           service.VatGroupSa ||
//           service.VatGourpSa ||
//           service.TaxCode ||
//           "";

//         const selectedTax = freightsWithCharges.find(
//           (t) => t.Code === targetTaxCode
//         );

//         const taxRate = Number(
//           service.TaxRate ||
//           selectedTax?.Rate ||
//           0
//         );

//         addLine({
//           ItemCode: accountCode,
//           AccountCode: accountCode,
//           AccountName: accountName,
//           Description: description,

//           Quantity: 0,
//           OnHand: 0,

//           Price: 0,
//           DiscountPercent: Number(
//             service.DiscountPercent ||
//             service.Discount ||
//             0
//           ),

//           TaxCode: targetTaxCode,
//           TaxRate: taxRate,
//           TaxAmount: 0,
//           LineTotal: 0,

//           Freight1Type: "",
//           Freight1LCAmount: 0,
//           Freight1TaxGroup: "",

//           Freight2Type: "",
//           Freight2LCAmount: 0,
//           Freight2TaxGroup: "",

//           Freight3Type: "",
//           Freight3LCAmount: 0,
//           Freight3TaxGroup: "",
//         });
//       });

//       setDialogOpen(false);
//       return;
//     }

//     items.forEach((item: Item) => {
//       const price = getCustomerPrice(item.Prices || []);

//       const targetTaxCode =
//         item.VatGourpSa ||
//         item.VatGroupSa ||
//         "";

//       const selectedTax = freightsWithCharges.find(
//         (t) => t.Code === targetTaxCode
//       );

//       const taxRate = Number(selectedTax?.Rate || 0);

//       const defaultWhsLine =
//         item.DefaultWhse || firstWhs;

//       const qtyInWhs = item.QtyInWhs || [];

//       const whRecord = qtyInWhs.find(
//         (w: any) =>
//           (w.WarehouseCode || w.warehouseCode) ===
//           defaultWhsLine
//       );

//       const initialOnHand = whRecord
//         ? whRecord.Qty ?? whRecord.qty ?? 0
//         : 0;

//       const uomVal = resolveUoMPreferModuleName(item.SalUnitMsr, uoms, item.UoM, item.UoMCode, item.UoMGroupEntry, item.UnitsOfMeasurment) || item.UoM || "";

//       addLine({
//         ItemCode: item.ItemCode,
//         ItemName:
//           item.ItemName ||
//           item.ItemDescription ||
//           "",

//         Quantity: 1,
//         OnHand: initialOnHand,
//         Price: price,

//         TaxCode: targetTaxCode,
//         TaxRate: taxRate,

//         WarehouseCode: defaultWhsLine,

//         BPLid: resolveBranchForWarehouse(
//           defaultWhsLine,
//           warehouses
//         ),

//         UoMCode: uomVal,
//         UgpEntry: item.UgpEntry,

//         MeasureUnit:
//           item.MeasureUnit ||
//           getUoMName(uomVal) ||
//           "",

//         ManSerNum: item.ManSerNum,
//         ManBtchNum: item.ManBtchNum,
//         QtyInWhs: qtyInWhs,
//       });
//     });

//     setDialogOpen(false);
//   };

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
//       key: "LineTotal",
//       title: "Line Total",
//       width: 180,
//     },
//     {
//       key: "TaxAmount",
//       title: "Tax Amount (LC)",
//       width: 180,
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

//     return (
//       fieldAccess.includes(col.key) &&
//       getFieldSettings(
//         config.type,
//         "linesFieds",
//         col.key
//       ).visible !== false
//     );
//   });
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

//   const handleAddRow = () => {
//     if (!selectedCardCode) {
//       const field = document.getElementById("card-code-field");

//       if (field) {
//         field.classList.add("animate-glow-red-blink");
//         setTimeout(() => {
//           field.classList.remove("animate-glow-red-blink");
//         }, 3000);
//       }

//       return;
//     }

//     if (documentMode === "service") {
//       addLine({
//         ItemCode: "",
//         AccountCode: "",
//         AccountName: "",
//         ItemName: "",
//         Description: "",
//         OnHand: 0,
//         Quantity: 1,
//         UnitPrice: 0,
//         DiscountPercent: 0,
//         TaxCode: "",
//         TaxRate: 0,
//         TaxTotal: 0,
//         TaxAmount: 0,
//         LineTotal: 0,
//         PriceAfterVAT: 0,
//         GrossTotal: 0,
//         CostingCode: "",
//         CostingCode2: "",
//         CostingCode3: "",
//         CostingCode4: "",
//         CostingCode5: "",
//         ProjectCode: "",
//         TaxOnly: false,
//         Price: 0,
//       });

//       return;
//     }

//     setDialogOpen(true);
//   };

//   return (
//     <>
//       <div className="relative flex w-full min-w-0 flex-col overflow-visible pt-2 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">

//         {/* ==================== TABS ==================== */}
//         <div className="w-full">
//         <div
//             role="tablist"
//             aria-label="Document sections"
//             className="relative z-10 -mb-px flex items-end [&_button]:!h-auto [&_button]:!px-4 [&_button]:!py-1.5"
//           >
//             {/* tabs se pehle chhoti si line */}
//             <div aria-hidden="true" className="w-2 shrink-0 border-b border-[#808588]" />

//             <TabButton
//               active={activeTab === "content"}
//               onClick={() => setActiveTab("content")}
//               label="Contents"
//               id="document-content-tab"
//               controls="document-content-panel"
//             />

//             {isARInvoice && (
//               <TabButton
//                 active={activeTab === "accounting"}
//                 onClick={() => setActiveTab("accounting")}
//                 label="Accounting"
//                 id="document-accounting-tab"
//                 controls="document-accounting-panel"
//               />
//             )}

//             <TabButton
//               active={activeTab === "attachments"}
//               onClick={() => setActiveTab("attachments")}
//               label="Attachments"
//               count={attachments.length}
//               id="document-attachments-tab"
//               controls="document-attachments-panel"
             
//             />

//             {/* tabs ke baad poori width tak line */}
//             <div aria-hidden="true" className="flex-1 border-b border-[#808588]" />
//           </div>

//           {/* ==================== CONTENT TAB ==================== */}
//           {activeTab === "content" && (
//             <div
//               role="tabpanel"
//               id="document-content-panel"
//               aria-labelledby="document-content-tab"
//               tabIndex={0}
//               className="min-h-[70px] w-full min-w-0 max-w-full overflow-hidden border border-[#808588] bg-transparent p-3"
//             >
//               {/* ==================== DOCUMENT TYPE ==================== */}
//                <div className="w-full min-w-0">
//           <div className="mb-2 flex items-center gap-3">
//             <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
//               Type
//             </AppLabel>

//             <Select>
//               <SelectTrigger className="w-48 !h-7 py-0 text-xs">
//                 <SelectValue placeholder="Select type" />
//               </SelectTrigger>

//               <SelectContent>
//                 <SelectItem value="items">Items</SelectItem>
//                 <SelectItem value="service">Service</SelectItem>
//               </SelectContent>
//             </Select>
//           </div>

//           <div className="relative w-full min-w-0">
//             {!isTableDisabled && (
//               <div className="absolute -top-3 left-2 z-50">
//                 <TooltipProvider>
//                   <Tooltip>
//                     <TooltipTrigger asChild>
//                       <Button
//                         type="button"
//                         size="icon"
//                         // onClick={handleAddItemClick}
//                         className="h-8 w-8 rounded-full border-2 border-white bg-emerald-600 text-white shadow-sm transition-all hover:scale-110 hover:bg-emerald-700 active:scale-95"
//                       >
//                         <Plus className="h-4 w-4 stroke-[2.5px]" />
//                       </Button>
//                     </TooltipTrigger>
//                     <TooltipContent
//                       side="right"
//                       className="z-[100] border-emerald-500 bg-emerald-600 font-semibold text-white"
//                     >
//                       Add Item
//                     </TooltipContent>
//                   </Tooltip>
//                 </TooltipProvider>
//               </div>
//             )}

//             <ResizableTable
//               columns={columns}
//               data={lines}
//               variant="sales"
//               disabled={isTableDisabled}
//               emptyMessage="No items added yet."
//               onRowContextMenu={handleRowContextMenu}
//               renderRow={(line, idx) => (
//                 <DocumentLineRow index={idx} line={line} />
//               )}
//               rowClassName={(line) =>
//                 hasInvalidPrice(line)
//                   ? "bg-amber-50 hover:bg-amber-100"
//                   : ""
//               }
//             />
//           </div>

//           {contextMenu && (
//             <div
//               className="fixed z-[100] w-[min(18rem,calc(100vw-1.5rem))] overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-xl"
//               style={{ top: contextMenu.y, left: contextMenu.x }}
//               onMouseLeave={() => setContextMenu(null)}
//             >
//               <button
//                 type="button"
//                 className="flex w-full items-start gap-2.5 rounded-sm px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#EDF5FC] hover:text-[#0070B1]"
//                 onClick={() => {
//                   const isBatch = ["y", "tyes"].includes(
//                     String(contextMenu.line.ManBtchNum).toLowerCase()
//                   );

//                   setSelectedLineForModal(contextMenu.line);

//                   if (isBatch) {
//                     setBatchModalOpen(true);
//                   } else {
//                     setSerialModalOpen(true);
//                   }

//                   setContextMenu(null);
//                 }}
//               >
//                 <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0070B1]" />
//                 <span className="leading-5">
//                   {["y", "tyes"].includes(
//                     String(contextMenu.line.ManBtchNum).toLowerCase()
//                   )
//                     ? "Batch Number Transactions Report"
//                     : "Serial Number Transactions Report"}
//                 </span>
//               </button>
//             </div>
//           )}
//         </div>
//             </div>
            
//           )}

//           {/* ==================== ATTACHMENTS TAB ==================== */}
//           {activeTab === "attachments" && (
//             <div
//               role="tabpanel"
//               id="document-attachments-panel"
//               aria-labelledby="document-attachments-tab"
//               tabIndex={0}
//               className="min-h-[70px] border border-[#808588] bg-transparent p-3"
//             >
//               <AttachmentsTab
//                 attachments={attachments}
//                 addAttachment={addAttachment}
//                 removeAttachment={removeAttachment}
//                 updateAttachment={updateAttachment}
//                 isTableDisabled={isTableDisabled}
//               />
//             </div>
//           )}

//           {/* ==================== ACCOUNTING TAB ==================== */}
//           {activeTab === "accounting" && isARInvoice && (
//             <div
//               role="tabpanel"
//               id="document-accounting-panel"
//               aria-labelledby="document-accounting-tab"
//               tabIndex={0}
//               className="min-h-[70px] w-full space-y-4 border border-[#808588] bg-transparent p-4"
//             >

//               {/* CONSOLIDATION TYPE */}
//               <div className="flex items-center gap-3">
//                 <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Consolidation Type
//                 </AppLabel>

//                 <Select
//                   value={watch("FatherType") || ""}
//                   onValueChange={(value) =>
//                     setValue("FatherType", value, {
//                       shouldDirty: true,
//                     })
//                   }
//                   disabled={isEditMode}
//                 >
//                   <SelectTrigger
//                     className="!h-7 w-48 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100"
//                     data-fms-field="FatherType"
//                   >
//                     <SelectValue placeholder="Select type" />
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

//               {/* FATHER CARD */}
//               <div className="flex items-center gap-3">
//                 <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
//                   Father Card
//                 </AppLabel>

//                 <div
//                   className="flex w-48 items-center gap-1"
//                   data-fms-field="FatherCard"
//                 >
//                   <Input
//                     {...register("FatherCard")}
//                     disabled
//                     className={cn(sapFieldClasses, "h-[21px] min-w-0")}
//                     placeholder="Select business partner"
//                   />

//                   <Button
//                     type="button"
//                     variant="outline"
//                     size="icon"
//                     className="h-7 w-7 shrink-0"
//                     disabled={isEditMode}
//                     onClick={() => setFatherCardModalOpen(true)}
//                   >
//                     <Search className="h-3.5 w-3.5" />
//                   </Button>
//                 </div>
//               </div>
//             </div>
//           )}
//         </div>

//         {/* ==================== BUSINESS PARTNER DIALOG ==================== */}
//         <BusinessPartnerSelectorDialog
//           open={fatherCardModalOpen}
//           onClose={() => setFatherCardModalOpen(false)}
//           onSelect={(bp: BusinessPartner) => {
//             setValue("FatherCard", bp.CardCode, {
//               shouldDirty: true,
//             });

//             setFatherCardModalOpen(false);
//           }}
//           cardType="C"
//         />

//         {/* ==================== ITEM SELECTOR DIALOG ==================== */}
//         <ItemSelectorDialog
//           open={dialogOpen}
//           onClose={() => setDialogOpen(false)}
//           onSelectItems={handleOnSelectItems}
//           itemUsage="sales"
//           type={documentMode === "service" ? "service" : "item"}
//         />

//         {/* ==================== EXCEL PASTE RESULTS ==================== */}
//         <BulkResultModal
//           open={excelPasteResultOpen}
//           onClose={() => setExcelPasteResultOpen(false)}
//           title="Excel Paste Results"
//           rows={excelPasteResultRows}
//         />

//         {/* ==================== SERIAL NUMBER DIALOG ==================== */}
//         {selectedLineForModal && (
//           <SerialNumberSelectionDialog
//             open={serialModalOpen}
//             onClose={() => {
//               setSerialModalOpen(false);
//               setSelectedLineForModal(null);
//             }}
//             onConfirm={(selections) => {
//               const state = useSalesDocument.getState();

//               if (selections.serials) {
//                 Object.entries(selections.serials).forEach(
//                   ([itemCode, serials]) => {
//                     state.setLineSerials(itemCode, serials);
//                   }
//                 );

//                 toast.success(
//                   "Serial numbers allocated successfully"
//                 );
//               }
//             }}
//             lines={lines}
//             initialItemCode={selectedLineForModal.ItemCode}
//           />
//         )}

//         {/* ==================== BATCH NUMBER DIALOG ==================== */}
//         {selectedLineForModal && (
//           <BatchNumberSelectionDialog
//             open={batchModalOpen}
//             onClose={() => {
//               setBatchModalOpen(false);
//               setSelectedLineForModal(null);
//             }}
//             onConfirm={(selections) => {
//               const state = useSalesDocument.getState();

//               if (selections.batches) {
//                 Object.entries(selections.batches).forEach(
//                   ([itemCode, batches]) => {
//                     state.setLineBatches(itemCode, batches);
//                   }
//                 );

//                 toast.success(
//                   "Batch numbers allocated successfully"
//                 );
//               }
//             }}
//             lines={lines}
//             initialItemCode={selectedLineForModal.ItemCode}
//           />
//         )}
//       </div>
//     </>

//   );
// }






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
import { useSalesDocConfig } from "./SalesDocumentLayout";
import { FileText, Paperclip, Plus, Search } from "lucide-react";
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
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// SAP B1 jaisi shape: left side slanted, top corners halki rounded.
// "Z" path ko band karta hai taake fill sirf shape ke andar rahe.
const TAB_FILL_PATH = "M0 24 L8 3 Q9 1 12 1 L154 1 Q157 1 157.5 4 L159.5 24 Z";
// Stroke wale path mein "Z" nahi, taake neeche border line na bane.
const TAB_STROKE_PATH = "M0 24 L8 3 Q9 1 12 1 L154 1 Q157 1 157.5 4 L159.5 24";

type TabButtonProps = {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
  id: string;
  controls: string;
};

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  id,
  controls,
  count,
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
        // button ka apna rectangle background band, color sirf SVG se aayega
        "!bg-transparent !bg-none !shadow-none",
        "font-[Arial,Tahoma,sans-serif] text-sm font-medium leading-[18px]",
        active
          ? "text-white"
          : "text-slate-300 transition-colors hover:text-white",
        // active tab thora ooncha aur neeche se panel ke sath juda hua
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

const sapFieldClasses =
  "rounded-[3px] border border-[#89939C] bg-[#D0D3D6] px-[5px] py-[2px] font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)] focus:border-[#536575] focus-visible:border-[#536575] focus-visible:ring-0 disabled:bg-[#B8BEC4] disabled:opacity-100";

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

  const handleAddRow = () => {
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
  };

  return (
    <>
      <div className="relative flex w-full min-w-0 flex-col overflow-visible pt-2 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">

        {/* ==================== TABS ==================== */}
        <div className="w-full">
          <div
            role="tablist"
            aria-label="Document sections"
            className="relative z-10 -mb-px flex items-end [&_button]:!h-auto [&_button]:!px-4 [&_button]:!py-1.5"
          >
            {/* tabs se pehle chhoti si line */}
            <div aria-hidden="true" className="w-2 shrink-0 border-b border-slate-300" />

            <TabButton
              active={activeTab === "content"}
              onClick={() => setActiveTab("content")}
              icon={FileText}
              label="Contents"
              id="document-content-tab"
              controls="document-content-panel"
            />

            {isARInvoice && (
              <TabButton
                active={activeTab === "accounting"}
                onClick={() => setActiveTab("accounting")}
                icon={FileText}
                label="Accounting"
                id="document-accounting-tab"
                controls="document-accounting-panel"
              />
            )}

            <TabButton
              active={activeTab === "attachments"}
              onClick={() => setActiveTab("attachments")}
              icon={Paperclip}
              label="Attachments"
              count={attachments.length}
              id="document-attachments-tab"
              controls="document-attachments-panel"
            />

            {/* tabs ke baad poori width tak line */}
            <div aria-hidden="true" className="flex-1 border-b border-slate-300" />
          </div>

          {/* ==================== CONTENT TAB ==================== */}
          {activeTab === "content" && (
            <div
              role="tabpanel"
              id="document-content-panel"
              aria-labelledby="document-content-tab"
              tabIndex={0}
              className="h-[270px] w-full min-w-0 max-w-full overflow-x-hidden overflow-y-auto border border-slate-300 bg-transparent p-3"
            >
              {/* ==================== DOCUMENT TYPE ==================== */}
              <div className="w-full min-w-0">
                <div className="mb-4 flex items-center gap-3">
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
                    <div className="absolute -top-5 left-2 z-50">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              type="button"
                              size="icon"
                               onClick={handleAddItemClick}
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
            </div>
          )}

          {/* ==================== ATTACHMENTS TAB ==================== */}
          {activeTab === "attachments" && (
            <div
              role="tabpanel"
              id="document-attachments-panel"
              aria-labelledby="document-attachments-tab"
              tabIndex={0}
              className="h-[270px] overflow-y-auto border border-slate-300 bg-transparent p-3"
            >
              <AttachmentsTab
                attachments={attachments}
                addAttachment={addAttachment}
                removeAttachment={removeAttachment}
                updateAttachment={updateAttachment}
                isTableDisabled={isTableDisabled}
              />
            </div>
          )}

          {/* ==================== ACCOUNTING TAB ==================== */}
          {activeTab === "accounting" && isARInvoice && (
            <div
              role="tabpanel"
              id="document-accounting-panel"
              aria-labelledby="document-accounting-tab"
              tabIndex={0}
              className="h-[270px] w-full space-y-4 overflow-y-auto border border-slate-300 bg-transparent p-4"
            >

              {/* CONSOLIDATION TYPE */}
              <div className="flex items-center gap-3">
                <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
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
                    className="!h-7 w-48 rounded-sm border border-[#818689] bg-[#B4B8BB] px-3 py-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] shadow-none data-[placeholder]:text-slate-400 disabled:cursor-default disabled:opacity-100"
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
                <AppLabel className="w-28 shrink-0 font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26]">
                  Father Card
                </AppLabel>

                <div
                  className="flex w-48 items-center gap-1"
                  data-fms-field="FatherCard"
                >
                  <Input
                    {...register("FatherCard")}
                    disabled
                    className={cn(sapFieldClasses, "h-[21px] min-w-0")}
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
        </div>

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
    </>
  );
}