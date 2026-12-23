// import { useState, useEffect, useRef } from "react";
// import { useFormContext } from "react-hook-form";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { AppLabel } from "@/components/Custom/AppLabel";
// import { Loader2, Search } from "lucide-react";
// import { toast } from "sonner";
// import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
// import { usePRDDocConfig } from "./PRDDocumentLayout";
// import { resolveDocAuthStatus } from "@/lib/approval/approvalHeaderBadge";
// import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";

// import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
// import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
// import { Warehouse } from "@/types/warehouse/warehouse";
// import { GenericModal } from "@/modals/GenericModal";
// import { getBOMList, getDisassembleProductionOrders, getIssueForProduction, getProductionOrder, getReceiptFromProduction, getReleasedProductionOrders } from "@/api+/sap/production/productionService";
// import { getItemsList } from "@/api+/sap/master-data/items";
// import { DocumentType as SAPDocumentType } from "@/types/master/DocumentType";
// import { Controller } from "react-hook-form";
// import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
// import { Item } from "@/types/sales/Item.type";
// import { ConfirmationModal } from "@/modals/ConfirmationModal";
// import { useAuthStore } from "@/stores/useAuthStore";
// import { useSearchParams, useRouter, usePathname } from "next/navigation";
// import { useDocNavParams } from "@/lib/docNavParams";
// import { getDocumentsList } from "@/api+/sap/common/documentService";
// import { getDraftDocument } from "@/api+/sap/draft/draftService";
// import { List } from "lucide-react";
// import { useUDFStore } from "@/stores/useUDFStore";
// import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
// import { useDocumentRights } from "@/hooks/useDocumentRights";
// import { useBranchStore } from "@/stores/useBranchStore";
// import { useApprovalSettings } from "@/hooks/useApprovalSettings";
// import { getBusinessPartnerProjects } from "@/api+/sap/BusinessPartner/BPService";

// const FormattedHeaderInput = ({ value, onChange, onBlur, placeholder, className, id }: any) => {
//   const [localValue, setLocalValue] = useState(value ? value.toString() : "");

//   useEffect(() => {
//     if (document.activeElement !== document.getElementById(id)) {
//       setLocalValue(value !== undefined && value !== null ? Number(value).toLocaleString() : "");
//     }
//   }, [value, id]);

//   return (
//     <Input
//       id={id}
//       type="number"
//       className={className}
//       value={value ?? ""}
//       onChange={(e) => {
//         const val = e.target.value;
//         let numericVal = Number(val);
//         if (!isNaN(numericVal)) {
//           onChange(numericVal);
//         }
//       }}
//       onBlur={() => {
//         onBlur();
//       }}
//       placeholder={placeholder}
//     />
//   );
// };

// export function PRDDocumentHeader() {
//   const {
//     register,
//     watch,
//     setValue,
//     control,
//     getValues,
//     formState: { errors },
//   } = useFormContext();

//   const [isLoading, setIsLoading] = useState(false);
//   const [searchValue, setSearchValue] = useState("");
//   const [bomModalOpen, setBomModalOpen] = useState(false);
//   const [whsModalOpen, setWhsModalOpen] = useState(false);
//   const [itemSelectorOpen, setItemSelectorOpen] = useState(false);
//   const [showTypeConfirm, setShowTypeConfirm] = useState(false);
//   const [pendingType, setPendingType] = useState<string | null>(null);
//   const [dataList, setDataList] = useState<any[]>([]);
//   const [isLoadingItems, setIsLoadingItems] = useState(false);
//   const [skip, setSkip] = useState(0);
//   const [hasMore, setHasMore] = useState(true);
//   const [modalType, setModalType] = useState<"bom" | "order" | "list">("bom");
//   const [isMultiBom, setIsMultiBom] = useState(false);
//   const [docListModalOpen, setDocListModalOpen] = useState(false);
//   const [documentsList, setDocumentsList] = useState<any[]>([]);
//   const [isLoadingList, setIsLoadingList] = useState(false);
//   const [listSkip, setListSkip] = useState(0);
//   const [listHasMore, setListHasMore] = useState(true);
//   const [listSearch, setListSearch] = useState("");
//   const [selectedMultiBomHeader, setSelectedMultiBomHeader] = useState<any | null>(null);
//   const [variantModalOpen, setVariantModalOpen] = useState(false);
//   const [loadedStatus, setLoadedStatus] = useState<string>("");
//   const LIST_PAGE_SIZE = 20;

//   const { loadFromDocument, warehouses, setWarehouses, loadFromBOM, recalculateFromHeader, reset: resetStore, selectedBOM, initialStatus, setBranch, setAllLinesProject } = useIFPRDDocument();
//   const fieldAccess = useIFPRDDocument((s) => s.fieldAccess);
//   const linesCount = useIFPRDDocument((s) => s.lines.length);

//   const [projectModalOpen, setProjectModalOpen] = useState(false);
//   const [projects, setProjects] = useState<any[]>([]);
//   const [projectsLoading, setProjectsLoading] = useState(false);
//   const [showProjectConfirm, setShowProjectConfirm] = useState(false);
//   const [pendingProjectCode, setPendingProjectCode] = useState<string | null>(null);

//   const loadProjects = async () => {
//     try {
//       setProjectsLoading(true);
//       const response = await getBusinessPartnerProjects();
//       setProjects(response);
//     } catch (error) {
//       console.error("Failed to load projects:", error);
//       setProjects([]);
//     } finally {
//       setProjectsLoading(false);
//     }
//   };
//   const hasFieldAccess = (f: string) => fieldAccess.includes(f);
//   const { loadWarehouses } = useMasterDataStore();
//   const { assignedBranches, sessionDefaultBranch } = useBranchStore();
//   const { multiBranchEnabled } = useApprovalSettings();
//   const watchedBranch = watch("BPL_IDAssignedToInvoice");
//   const docEntryForBranch = watch("DocEntry") || watch("AbsoluteEntry");
//   const { allowMultiBom: allowMultiBomConfig } = useAuthStore();
//   const config = usePRDDocConfig();
//   const { allowedActions } = useDocumentRights(config.type);
//   const docType = config.type;
//   const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);
//   const watchedPlannedQty = watch("PlannedQuantity");

//   const searchParams = useSearchParams();
//   const router = useRouter();
//   const pathname = usePathname();
//   const docNav = useDocNavParams();
//   const autoCreatedRef = useState(() => ({ current: false }))[0];
//   const lastAutoNavKeyRef = useRef<string | null>(null);

//   useEffect(() => {
//     const isDraft = (docNav.draft ?? searchParams.get("draft")) === "1";
//     const draftEntryParam = docNav.draftEntry ?? searchParams.get("draftEntry") ?? "";
//     const docEntryParam = docNav.docEntry ?? searchParams.get("docEntry") ?? "";

//     if (!(isDraft && draftEntryParam) && !docEntryParam) return;

//     const navKey = isDraft && draftEntryParam ? `draft:${draftEntryParam}` : `doc:${docEntryParam}`;
//     if (lastAutoNavKeyRef.current === navKey) return;
//     lastAutoNavKeyRef.current = navKey;

//     if (isDraft && draftEntryParam) {
//       const draftId = parseInt(draftEntryParam);
//       if (!isNaN(draftId)) {
//         loadDraftDoc(draftId);
//       }
//     } else if (docEntryParam) {
//       setSearchValue(docEntryParam);
//       fetchDocument(docEntryParam);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [docNav.docEntry, docNav.draftEntry, docNav.draft, searchParams]);

//   const loadDraftDoc = async (draftId: number) => {
//     setIsLoading(true);
//     try {
//       const documentData = await getDraftDocument(draftId);
//       if (documentData) {
//         const resolvedDocument = await withResolvedPostedDocument(
//           documentData as Record<string, unknown>,
//           draftId
//         );
//         fetchUdfDefinitions(docType, true);
//         loadFromDocument(resolvedDocument, docType);
//         setValue("DocEntry", resolvedDocument.DocEntry || 0);
//         setValue("DocNum", resolvedDocument.DocNum || 0);
//         setValue("Comments", resolvedDocument.Comments || "");
//         setValue("AuthorizationStatus", resolveDocAuthStatus(resolvedDocument));
//         setValue("U_WP_ApprEngine", (resolvedDocument as any).U_WP_ApprEngine || "");
//         setValue("U_WP_ApprStatus", (resolvedDocument as any).U_WP_ApprStatus || "");
//         const draftBranch = (resolvedDocument.BPL_IDAssignedToInvoice ?? resolvedDocument.BPLId) as number | null;
//         setValue("BPL_IDAssignedToInvoice", draftBranch);
//         setBranch(draftBranch ?? null);
//         useIFPRDDocument.getState().setLoadedDraftData(resolvedDocument);
//         if (redirectIfWpGeneratedDraft(router, pathname, docType, resolvedDocument)) {
//           return;
//         }
//       } else {
//         toast.error(`Draft document ${draftId} not found.`);
//       }
//     } catch (error: any) {
//       toast.error(error.message || "Failed to load draft document.");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (!docEntryForBranch && !watchedBranch && sessionDefaultBranch !== null) {
//       setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
//       setBranch(sessionDefaultBranch);
//     }
//   }, [docEntryForBranch, watchedBranch, sessionDefaultBranch, setValue, setBranch]);

//   useEffect(() => {
//     const fetchWarehouses = async () => {
//       try {
//         const res = await loadWarehouses();
//         setWarehouses(res);
//       } catch (error) {
//         console.error("Failed to fetch warehouses", error);
//       }
//     };
//     if (warehouses.length === 0) {
//       fetchWarehouses();
//     }
//   }, [setWarehouses, warehouses.length, loadWarehouses]);

//   const watchedWhs = watch("Warehouse");

//   useEffect(() => {
//     if (warehouses.length > 0) {
//       if (!watchedWhs) {
//         setValue("Warehouse", warehouses[0].WhsCode, { shouldDirty: true });
//       }
//     }
//   }, [warehouses, watchedWhs, setValue]);

//   useEffect(() => {
//     if (watchedPlannedQty !== undefined) {
//       recalculateFromHeader(Number(watchedPlannedQty));
//     }
//   }, [watchedPlannedQty]);

//   const docNum = watch("DocNum");
//   const absEntry = watch("AbsoluteEntry");

//   useEffect(() => {
//     if (!absEntry || Number(absEntry) === 0) {
//       setLoadedStatus("");
//     }
//   }, [absEntry]);

//   useEffect(() => {
//     if (docNum) {
//       setSearchValue(docNum.toString());
//     }
//   }, [docNum]);

//   useEffect(() => {
//     if (isMultiBom) {
//       setValue("ProductionOrderType", "bopotSpecial", { shouldValidate: true });
//     }
//     else{
//       setValue("ProductionOrderType", "bopotStandard", { shouldValidate: true });
//     }

//   }, [isMultiBom]);

//   const getResourceName = (type: number) => {
//     switch (type) {
//       case SAPDocumentType.ProductionOrder: return "ProductionOrders";
//       case SAPDocumentType.IssueForProduction: return "InventoryGenExits";
//       case SAPDocumentType.ReceiptFromProduction: return "InventoryGenEntries";
//       default: return "";
//     }
//   };

//   const isSapBomRecord = (item: any) => {
//     return Boolean(item?.TreeCode || item?.ProductDescription || Array.isArray(item?.ProductTreeLines));
//   };

//   const isMultiBomRecord = (item: any) => {
//     return !isSapBomRecord(item) && Boolean(
//       item?.U_PCode ||
//       item?.U_Name ||
//       item?.U_BOMCode ||
//       item?.U_BOMName ||
//       item?.Code ||
//       item?.Name ||
//       Array.isArray(item?.lines)
//     );
//   };

//   const searchRequestIdRef = useRef(0);

//   const fetchDocumentsList = async (isLoadMore = false, searchText?: string) => {
//     const resourceName = getResourceName(docType);
//     if (!resourceName) return;

//     const requestId = ++searchRequestIdRef.current;
//     const currentSkip = isLoadMore ? listSkip + LIST_PAGE_SIZE : 0;

//     setIsLoadingList(true);
//     try {
//       const data = await getDocumentsList(resourceName, currentSkip, LIST_PAGE_SIZE, searchText);
      
//       if (requestId !== searchRequestIdRef.current) return;

//       const newDocs = (data || []).map((d: any) => ({
//         ...d,
//         // Fallbacks for Issue and Receipt to resolve empty Item columns
//         ItemNo: d.ItemNo || d.U_ItemCode || d.ItemCode || (d.DocumentLines && d.DocumentLines[0]?.ItemCode) || "",
//         ItemName: d.ProductDescription || d.U_ItemName || d.ItemName || (d.DocumentLines && d.DocumentLines[0]?.ItemDescription) || "",
//         // Format SAP enums for nice display
//         ProductionOrderStatus: d.ProductionOrderStatus?.replace("bopos", "") || d.ProductionOrderStatus,
//         DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
//       }));

//       if (isLoadMore) {
//         setDocumentsList(prev => [...prev, ...newDocs]);
//         setListSkip(currentSkip);
//       } else {
//         setDocumentsList(newDocs);
//         setListSkip(0);
//       }

//       setListHasMore(newDocs.length === LIST_PAGE_SIZE);
//     } catch (error) {
//       if (requestId === searchRequestIdRef.current) {
//         toast.error("Failed to fetch documents list.");
//       }
//     } finally {
//       if (requestId === searchRequestIdRef.current) {
//         setIsLoadingList(false);
//       }
//     }
//   };

//   const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
//     fetchDocumentsList(false, val);
//   }, 400);

//   useEffect(() => {
//     if (!docListModalOpen) {
//       setDocumentsList([]);
//       setListSearch("");
//       setIsLoadingList(false);
//       debouncedFetchDocumentsList.cancel();
//     }
//   }, [docListModalOpen]);

//   useEffect(() => {
//     const handleKeyDown = (e: KeyboardEvent) => {
//       if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
//         e.preventDefault();
//         e.stopPropagation();
//         setDocListModalOpen(true);
//         fetchDocumentsList(false);
//       }
//     };
//     document.addEventListener('keydown', handleKeyDown);
//     return () => document.removeEventListener('keydown', handleKeyDown);
//   }, [docType, listSkip, listHasMore]);

//   const fetchDocument = async (baseRef: string) => {
//     var documentData: any;
//     if (!baseRef) {
//       toast.error("Invalid Document Number entered.");
//       return;
//     }

//     useIFPRDDocument.getState().setLoadedDraftData(null);
//     setIsLoading(true);
//     try {
//       if (docType === SAPDocumentType.IssueForProduction) {
//         documentData = await getIssueForProduction(Number(baseRef));
//       } else if (docType === SAPDocumentType.ProductionOrder) {
//         documentData = await getProductionOrder(Number(baseRef));
//       } else if (docType === SAPDocumentType.ReceiptFromProduction) {
//         documentData = await getReceiptFromProduction(Number(baseRef));
//       }

//       if (documentData && (documentData.DocEntry || documentData.AbsoluteEntry)) {
//         resetStore();
//         loadFromDocument(documentData, docType);
//         setValue("AuthorizationStatus", resolveDocAuthStatus(documentData));
//         setValue("U_WP_ApprEngine", (documentData as any).U_WP_ApprEngine || "");
//         const loadedBranch = documentData.BPL_IDAssignedToInvoice ?? documentData.BPLId ?? null;
//         setValue("BPL_IDAssignedToInvoice", loadedBranch, { shouldDirty: true });
//         setBranch(loadedBranch);
//         // Map header fields to form
//         if (docType === SAPDocumentType.ProductionOrder) {
//           setValue("AbsoluteEntry", documentData.AbsoluteEntry, { shouldDirty: true });
//           setValue("DocNum", documentData.DocumentNumber, { shouldDirty: true });
//           setValue("ItemNo", documentData.ItemNo, { shouldDirty: true });
//           setValue("Project", documentData.Project || documentData.ProjectCode || "", { shouldDirty: true });
//           setValue("ProductDescription", documentData.ProductDescription, { shouldDirty: true });
//           setValue("PlannedQuantity", documentData.PlannedQuantity, { shouldDirty: true });
//           setValue("Warehouse", documentData.Warehouse, { shouldDirty: true });
//           setValue("Priority", documentData.Priority, { shouldDirty: true });
//           setValue("StartDate", documentData.StartDate?.split("T")[0], { shouldDirty: true });
//           setValue("DueDate", documentData.DueDate?.split("T")[0], { shouldDirty: true });
//           setValue("CreationDate", documentData.CreationDate?.split("T")[0], { shouldDirty: true });
//           setValue("ProductionOrderType", documentData.ProductionOrderType, { shouldDirty: true });
//           setValue("Remarks", documentData.Remarks, { shouldDirty: true });
//           setValue("Comments", documentData.Remarks, { shouldDirty: true });
//           setValue("PostingDate", documentData.PostingDate?.split("T")[0], { shouldDirty: true });

//           setValue("DocNum", documentData.DocNum || documentData.DocumentNumber, { shouldDirty: true });
//           setValue("DocEntry", documentData.DocEntry || documentData.AbsoluteEntry, { shouldDirty: true });
//           setValue("AbsoluteEntry", documentData.AbsoluteEntry || documentData.DocEntry, { shouldDirty: true });
//           setLoadedStatus(documentData.ProductionOrderStatus || "boposPlanned");
//           setTimeout(() => {
//             setValue("ProductionOrderStatus", documentData.ProductionOrderStatus, { shouldDirty: true });
//           }, 100);
//         } else {
//           setValue("DocNum", documentData.DocNum || documentData.DocNumber, { shouldDirty: true });
//           setValue("DocEntry", documentData.DocEntry || documentData.AbsoluteEntry, { shouldDirty: true });
//           setValue("AbsoluteEntry", documentData.AbsoluteEntry || documentData.DocEntry, { shouldDirty: true });
//           setValue("DocDate", documentData.DocDate?.split("T")[0], { shouldDirty: true });
//           setValue("DocDueDate", documentData.DocDueDate?.split("T")[0], { shouldDirty: true });
//           setValue("TaxDate", documentData.TaxDate?.split("T")[0], { shouldDirty: true });
//           setValue("Comments", documentData.Comments, { shouldDirty: true });
//           setValue("JournalMemo", documentData.JournalMemo, { shouldDirty: true });
//         }

//         fetchUdfDefinitions(docType, true);

//         toast.success(`Document #${baseRef} loaded successfully.`);
//       } else {
//         resetStore();
//         setLoadedStatus("");
//         setValue("BPL_IDAssignedToInvoice", null, { shouldDirty: false });
//         setValue("DocNum", 0, { shouldDirty: false });
//         setValue("DocEntry", 0, { shouldDirty: false });
//         setValue("AbsoluteEntry", 0, { shouldDirty: false });
//         setValue("ItemNo", "", { shouldDirty: false });
//         setValue("ProductDescription", "", { shouldDirty: false });
//         setValue("Comments", "", { shouldDirty: false });
//         setValue("JournalMemo", "", { shouldDirty: false });
//         toast.info(`Document number ${baseRef} not found.`);
//       }
//     } catch (error: any) {
//       if (error.response?.status === 404) {
//         toast.info("Document not found.");
//       } else {
//         toast.error(error.message || "An error occurred while fetching the document.");
//       }
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const fetchItems = async (isReset = true) => {
//     const type = watch("ProductionOrderType");
//     if (!isMultiBom && type === "bopotSpecial") {
//       setItemSelectorOpen(true);
//       return;
//     }

//     setIsLoadingItems(true);
//     try {
//       const currentSkip = isReset ? 0 : skip;
//       let data = await getBOMList(isMultiBom, searchValue, currentSkip, 20);
//       const fetchedCount = data.length;
//       data = data.filter((item: any) => isMultiBom ? isMultiBomRecord(item) : isSapBomRecord(item));

//       // Normalize Multi BOM structure: map 'lines' to 'ProductTreeLines' for the store
//       if (isMultiBom && data.length > 0) {
//         data = data.map((d: any) => ({
//           ...d,
//           ProductTreeLines: d.lines || []
//         }));
//       }

//       if (isReset) {
//         setDataList(data);
//         setSkip(20);
//       } else {
//         setDataList((prev) => [...prev, ...data]);
//         setSkip(currentSkip + 20);
//       }
//       setHasMore(fetchedCount === 20);
//       setModalType("bom");
//       setBomModalOpen(true);
//     } catch (error) {
//       toast.error("Failed to fetch data");
//     } finally {
//       setIsLoadingItems(false);
//     }
//   };

//   const fetchOrders = async (isReset = true) => {
//     setIsLoadingItems(true);
//     try {
//       const currentSkip = isReset ? 0 : skip;
//       const productionOrderType = watch("ProductionOrderType");
//       let data = [];
//       if (productionOrderType === "bopotDisassembly") {
//         data = await getDisassembleProductionOrders(currentSkip, 20);
//       } else {
//         data = await getReleasedProductionOrders(currentSkip, docType);
//       }

//       const originalLength = data.length;

//       if (isReset) {
//         setDataList(data);
//         setSkip(20);
//       } else {
//         setDataList((prev) => [...prev, ...data]);
//         setSkip(currentSkip + 20);
//       }
//       setHasMore(originalLength === 20);
//       setModalType("order");
//       setBomModalOpen(true);
//     } catch (error) {
//       toast.error("Failed to fetch orders");
//     } finally {
//       setIsLoadingItems(false);
//     }
//   };

//   const handleSelectItem = (item: any) => {
//     if (modalType === "order") {
//       fetchDocument(item.DocumentNumber || item.DocNum);
//       setBomModalOpen(false);
//       return;
//     }

//     if (isMultiBom) {
//       setSelectedMultiBomHeader(item);
//       setVariantModalOpen(true);
//     } else {
//       const type = getValues("ProductionOrderType");
//       if (type === "bopotSpecial") {
//         setValue("ItemNo", item.ItemCode || item.ItemNo || "", { shouldDirty: true, shouldValidate: true });
//         setValue("ProductDescription", item.ItemName || item.Dscription || item.ProductDescription || "", { shouldDirty: true, shouldValidate: true });
//         resetStore();
//       } else {
//         const itemCode = item.TreeCode || item.ItemCode || item.U_PCode;
//         const itemName = item.ProductDescription || item.ItemName || item.U_Name || "";
//         setValue("ItemNo", itemCode, { shouldDirty: true, shouldValidate: true });
//         setValue("ProductDescription", itemName, { shouldDirty: true, shouldValidate: true });
//         const currentPlannedQty = watch("PlannedQuantity");
//         const plannedQty = currentPlannedQty ? Number(currentPlannedQty) : 0;
//         loadFromBOM(item, plannedQty);
//       }
//     }
//     setBomModalOpen(false);
//   };

//   const handleSelectVariants = (selectedLines: any[]) => {
//     if (!selectedMultiBomHeader) return;

//     const itemCode = selectedMultiBomHeader.TreeCode || selectedMultiBomHeader.ItemCode || selectedMultiBomHeader.U_PCode;
//     const itemName = selectedMultiBomHeader.ProductDescription || selectedMultiBomHeader.ItemName || selectedMultiBomHeader.U_Name || "";
    
//     setValue("ItemNo", itemCode, { shouldDirty: true, shouldValidate: true });
//     setValue("ProductDescription", itemName, { shouldDirty: true, shouldValidate: true });

//     const currentPlannedQty = watch("PlannedQuantity");
//     const plannedQty = currentPlannedQty ? Number(currentPlannedQty) : 0;

//     // Create a modified BOM object with only selected lines
//     const modifiedBOM = {
//       ...selectedMultiBomHeader,
//       ProductTreeLines: selectedLines.map(line => ({
//         ...line,
//         // Map fields if necessary for loadFromBOM
//         ItemCode: line.ComponentCode || line.ItemCode,
//         ItemName: line.ComponentName || line.ItemName,
//         Quantity: line.Quantity || line.U_Qty
//       }))
//     };

//     loadFromBOM(modifiedBOM, plannedQty);
//     setVariantModalOpen(false);
//     setSelectedMultiBomHeader(null);
//   };

//   const handleTypeChange = (newType: string) => {
//     const currentItem = watch("ItemNo");
//     if (currentItem) {
//       setPendingType(newType);
//       setShowTypeConfirm(true);
//     } else {
//       setValue("ProductionOrderType", newType, { shouldDirty: true });
//     }
//   };

//   const confirmTypeChange = () => {
//     if (!pendingType) return;
//     setValue("ProductionOrderType", pendingType, { shouldDirty: true });

//     if (pendingType === "bopotSpecial") {
//       resetStore();
//     } else if (selectedBOM) {
//       const currentPlannedQty = watch("PlannedQuantity");
//       loadFromBOM(selectedBOM, Number(currentPlannedQty || 0));
//     }
//     setShowTypeConfirm(false);
//   };

//   return (
//     <div className="flex flex-col gap-4">
//       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">

//         {config.headerFields.reference && hasFieldAccess("Ref2") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Reference</AppLabel>
//             <Input
//               type="text"
//               {...register("Ref2")}
//               className="h-8 flex-1"
//               placeholder="Enter Reference"
//               disabled={initialStatus === "boposClosed"}
//             />
//           </div>
//         )}

//         {config.headerFields.docDate && hasFieldAccess("TaxDate") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">
//               {docType === SAPDocumentType.ProductionOrder ? "Document Date" : "Posting Date"}
//             </AppLabel>
//             <Input type="date" {...register("TaxDate")} className="h-8 flex-1" disabled={initialStatus === "boposClosed"} />
//           </div>
//         )}

//         {config.headerFields.type && hasFieldAccess("ProductionOrderType") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Type</AppLabel>
//             <Select
//               onValueChange={handleTypeChange}
//               value={watch("ProductionOrderType") || "bopotStandard"}
//               disabled={!!watch("AbsoluteEntry")}
//             >
//               <SelectTrigger className="h-8 flex-1">
//                 <SelectValue placeholder="Select Type" />
//               </SelectTrigger>
//               <SelectContent>
//                 {!isMultiBom && (
//                   <SelectItem value="bopotStandard">Standard</SelectItem>
//                 )}
//                 <SelectItem value="bopotSpecial">Special</SelectItem>
//                 {!isMultiBom && (
//                   <SelectItem value="bopotDisassembly">Disassembly</SelectItem>
//                 )}
//               </SelectContent>
//             </Select>
//           </div>
//         )}

//         {config.headerFields.productNo && hasFieldAccess("ItemNo") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Product No.</AppLabel>
//             <div className="flex items-center gap-2 flex-1 relative">
//               <Input id="item-no-field" type="text" {...register("ItemNo")} className="h-8 min-w-[180px] max-w-[220px] bg-gray-100 text-gray-500 cursor-not-allowed" readOnly />
//               <div className="flex items-center gap-2">
//                 <Button
//                   type="button"
//                   variant="outline"
//                   size="icon"
//                   className="h-8 w-8 cursor-pointer"
//                   onClick={() => fetchItems(true)}
//                   disabled={initialStatus === "boposClosed"}
//                 >
//                   {isLoadingItems ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
//                 </Button>
//               </div>

//               {allowMultiBomConfig && (
//                 <div className="flex items-center gap-1 px-1.5 py-0.5 bg-neutral-100 rounded-md border border-neutral-200 shrink-0">
//                   <input
//                     type="checkbox"
//                     id="is-multi-bom"
//                     className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600 cursor-pointer"
//                     checked={isMultiBom}
//                     onChange={(e) => setIsMultiBom(e.target.checked)}
//                   />
//                   <label htmlFor="is-multi-bom" className="text-[9px] font-bold text-neutral-600 cursor-pointer uppercase tracking-tighter whitespace-nowrap">
//                     M-BOM
//                   </label>
//                 </div>
//               )}
//             </div>
//           </div>
//         )}

//         {config.headerFields.search && (
//           <div className="flex items-center gap-2">
//             <div className="w-28 shrink-0" /> 
//             <div className="flex items-center gap-2 flex-1">
//               <Input
//                 type="text"
//                 className="h-8 flex-1"
//                 value={searchValue}
//                 onChange={(e) => setSearchValue(e.target.value)}
//                 onKeyDown={(e) => {
//                   if (e.key === "Enter") {
//                     e.preventDefault();
//                     fetchDocument(searchValue);
//                   }
//                 }}
//                 placeholder="Search DocNum..."
//               />

//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 onClick={() => fetchDocument(searchValue)}
//               >
//                 {isLoading ? (
//                   <Loader2 className="h-4 w-4 animate-spin text-black" />
//                 ) : (
//                   <Search className="h-4 w-4 text-black" />
//                 )}
//               </Button>
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 onClick={() => {
//                   setDocListModalOpen(true);
//                   fetchDocumentsList(false);
//                 }}
//                 title="List documents (Ctrl+F)"
//               >
//                 {isLoadingList ? (
//                   <Loader2 className="h-4 w-4 animate-spin text-black" />
//                 ) : (
//                   <List className="h-4 w-4 text-black" />
//                 )}
//               </Button>
//             </div>
//           </div>
//         )}

//         {config.headerFields.productDescription && hasFieldAccess("ProductDescription") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Description</AppLabel>
//             <Input type="text" {...register("ProductDescription")} className="h-8 flex-1 bg-gray-100 text-gray-500 cursor-not-allowed" readOnly />
//           </div>
//         )}

//         {config.headerFields.status && hasFieldAccess("ProductionOrderStatus") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Status</AppLabel>
//             <Controller
//               name="ProductionOrderStatus"
//               control={control}
//               defaultValue="boposPlanned"
//               render={({ field }) => (
//                 <Select
//                   onValueChange={(val) => {
//                     if (val === "boposClosed" && !allowedActions.includes("CloseDocument")) {
//                       toast.error("You don't have rights to close document. Contact Portal Administration.");
//                       return;
//                     }
//                     field.onChange(val);
//                   }}
//                   value={field.value || "boposPlanned"}
//                   disabled={initialStatus === "boposClosed"}
//                 >
//                   <SelectTrigger className="h-8 flex-1">
//                     <SelectValue placeholder="Select Status" />
//                   </SelectTrigger>
//                   <SelectContent>
//                     {!loadedStatus && (
//                       <>
//                         <SelectItem value="boposPlanned">Planned</SelectItem>
//                         <SelectItem value="boposReleased">Released</SelectItem>
//                       </>
//                     )}
//                     {loadedStatus === "boposPlanned" && (
//                       <>
//                         <SelectItem value="boposPlanned">Planned</SelectItem>
//                         <SelectItem value="boposReleased">Released</SelectItem>
//                       </>
//                     )}
//                     {loadedStatus === "boposReleased" && (
//                       <>
//                         <SelectItem value="boposReleased">Released</SelectItem>
//                         <SelectItem value="boposClosed">Closed</SelectItem>
//                       </>
//                     )}
//                     {loadedStatus === "boposClosed" && (
//                       <SelectItem value="boposClosed">Closed</SelectItem>
//                     )}
//                   </SelectContent>
//                 </Select>
//               )}
//             />
//           </div>
//         )}

//         {config.headerFields.plannedQuantity && hasFieldAccess("PlannedQuantity") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Planned Qty</AppLabel>
//             <Controller
//               name="PlannedQuantity"
//               control={control}
//               render={({ field: { value, onChange, onBlur } }) => (
//                 <FormattedHeaderInput
//                   id="planned-qty-input"
//                   value={value}
//                   onChange={onChange}
//                   onBlur={onBlur}
//                   disabled={initialStatus === "boposClosed"}
//                   className="h-8 flex-1"
//                   placeholder="Enter Planned Qty"
//                 />
//               )}
//             />
//           </div>
//         )}

//         {config.headerFields.warehouse && hasFieldAccess("Warehouse") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Warehouse</AppLabel>
//             <div className="flex items-center gap-2 flex-1">
//               <Input
//                 type="text"
//                 className="h-8 flex-1 bg-gray-100 text-gray-500 cursor-not-allowed"
//                 value={watch("Warehouse") || ""}
//                 disabled={initialStatus === "boposClosed"}
//                 readOnly
//               />
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 onClick={() => setWhsModalOpen(true)}
//                 disabled={initialStatus === "boposClosed"}
//               >
//                 <Search className="h-4 w-4" />
//               </Button>
//             </div>
//           </div>
//         )}

//         {config.headerFields.priority && hasFieldAccess("Priority") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Priority</AppLabel>
//             <Input type="number" {...register("Priority")} className="h-8 flex-1 bg-gray-100 text-gray-500 cursor-not-allowed" readOnly />
//           </div>
//         )}

//         {config.headerFields.project && hasFieldAccess("HeaderProject") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Project</AppLabel>
//             <div className="flex items-center gap-2 flex-1">
//               <Input
//                 type="text"
//                 className="h-8 flex-1 bg-gray-100 text-gray-500 cursor-not-allowed"
//                 value={watch("Project") || ""}
//                 disabled
//                 readOnly
//               />
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 onClick={() => {
//                   loadProjects();
//                   setProjectModalOpen(true);
//                 }}
//                 disabled={initialStatus === "boposClosed"}
//               >
//                 {projectsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
//               </Button>
//             </div>
//           </div>
//         )}

//         {config.headerFields.orderDate && hasFieldAccess("CreationDate") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Order Date</AppLabel>
//             <Input type="date" {...register("CreationDate")} className="h-8 flex-1" disabled={!!docNum} />
//           </div>
//         )}

//         {config.headerFields.startDate && hasFieldAccess("StartDate") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Start Date</AppLabel>
//             <Input type="date" {...register("StartDate")} className="h-8 flex-1" disabled={!!docNum} />
//           </div>
//         )}

//         {config.headerFields.dueDate && hasFieldAccess("DueDate") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Due Date</AppLabel>
//             <Input type="date" {...register("DueDate")} className="h-8 flex-1" />
//           </div>
//         )}

//         {config.headerFields.branch && multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && (
//           <div className="flex items-center gap-2">
//             <AppLabel className="w-28 shrink-0">Branch</AppLabel>
//             <Select
//               value={watchedBranch ? String(watchedBranch) : ""}
//               onValueChange={(val) => {
//                 setValue("BPL_IDAssignedToInvoice", Number(val), { shouldDirty: true });
//                 setBranch(Number(val));
//               }}
//               disabled={initialStatus === "boposClosed"}
//             >
//               <SelectTrigger className="h-8 flex-1">
//                 <SelectValue placeholder="Select branch" />
//               </SelectTrigger>
//               <SelectContent>
//                 <SelectGroup>
//                   {assignedBranches.map((b) => (
//                     <SelectItem key={b.BPLID} value={String(b.BPLID)}>
//                       {b.BPLName}
//                       {b.Disabled === "tYES" ? " (Inactive)" : ""}
//                     </SelectItem>
//                   ))}
//                 </SelectGroup>
//               </SelectContent>
//             </Select>
//           </div>
//         )}



//       </div>

//       <GenericModal
//         title="Select Warehouse"
//         open={whsModalOpen}
//         onClose={() => setWhsModalOpen(false)}
//         onSelect={(wh: Warehouse) => {
//           setValue("Warehouse", wh.WhsCode, { shouldDirty: true });
//           setWhsModalOpen(false);
//         }}
//         data={warehouses}
//         columns={[
//           { key: "WhsCode", label: "Warehouse Code" },
//           { key: "WhsName", label: "Warehouse Name" },
//         ]}
//         getSelectValue={(item) => item}
//       />
      
//       <GenericModal
//         title="Select Variants (Multi BOM)"
//         open={variantModalOpen}
//         onClose={() => setVariantModalOpen(false)}
//         onSelect={handleSelectVariants}
//         data={selectedMultiBomHeader?.ProductTreeLines || []}
//         columns={[
//           { key: "ComponentCode", label: "Variant Code" },
//           { key: "ComponentName", label: "Variant Name" },
//           { key: "Quantity", label: "Qty" },
//         ]}
//         getSelectValue={(item) => item}
//         multiple={true}
//       />

//       <GenericModal
//         title={
//           modalType === "order"
//             ? "Select Production Order"
//             : (!isMultiBom && watch("ProductionOrderType") === "bopotSpecial")
//               ? "Select Item"
//               : isMultiBom
//                 ? "Select Bill of Materials (Multi BOM)"
//                 : "Select Bill of Materials"
//         }
//         open={bomModalOpen}
//         onClose={() => setBomModalOpen(false)}
//         onSelect={handleSelectItem}
//         data={dataList}
//         columns={
//           modalType === "order"
//             ? [
//               { key: "DocumentNumber", label: "Doc Num" },
//               { key: "ItemNo", label: "Item No" },
//               { key: "ProductionOrderType", label: "Type" },
//               { key: "PlannedQuantity", label: "Qty" },
//             ]
//             : (!isMultiBom && watch("ProductionOrderType") === "bopotSpecial")
//             ? [
//                 { key: "ItemCode", label: "Item No" },
//                 { key: "ItemName", label: "Description" },
//               ]
//               : isMultiBom
//                 ? [
//                   { key: "U_PCode", label: "Item No" },
//                   { key: "U_Name", label: "Description" },
//                 ]
//                 : [
//                   { key: "TreeCode", label: "Item No" },
//                   { key: "ProductDescription", label: "Description" },
//                 ]
//         }
//         getSelectValue={(item) => item}
//         isLoading={isLoadingItems}
//         onLoadMore={() => modalType === "order" ? fetchOrders(false) : fetchItems(false)}
//         hasMore={hasMore}
//       />

//       <GenericModal
//         title={`Select ${getResourceName(docType).replace(/([A-Z])/g, ' $1').trim()}`}
//         open={docListModalOpen}
//         onClose={() => setDocListModalOpen(false)}
//         onSelect={(val) => {
//           debouncedFetchDocumentsList.cancel();
//           setDocListModalOpen(false);
//           fetchDocument(val.toString());
//         }}
//         data={documentsList}
//         getSelectValue={(item) => item.DocNum || item.DocumentNumber}
//         columns={
//           docType === SAPDocumentType.ProductionOrder
//             ? [
//               { key: "DocumentNumber", label: "Doc Num" },
//               { key: "ItemNo", label: "Item No" },
//               { key: "PlannedQuantity", label: "Qty" },
//               { key: "ProductionOrderStatus", label: "Status" },
//               { key: "PostingDate", label: "Date" },
//             ]
//             : [
//               { key: "DocNum", label: "Doc Num" },
//               { key: "ItemNo", label: "Item No" },
//               { key: "ItemName", label: "Item Name" },
//               { key: "Comments", label: "Comments" },
//               { key: "DocumentStatus", label: "Status" },
//               { key: "DocDate", label: "Date" },
//             ]
//         }
//         isLoading={isLoadingList}
//         onLoadMore={() => fetchDocumentsList(true, listSearch)}
//         hasMore={listHasMore}
//         onSearch={(value) => {
//           setListSearch(value);
//           setDocumentsList([]);
//           setListSkip(0);
//           setIsLoadingList(true);
//           debouncedFetchDocumentsList(value);
//         }}
//         searchValue={listSearch}
//       />

//       <ItemSelectorDialog
//         open={itemSelectorOpen}
//         multiple={false}
//         itemUsage="inventory"
//         onClose={() => setItemSelectorOpen(false)}
//         onSelectItems={(items: Item[]) => {
//           if (items.length > 0) {
//             const item = items[0];
//             setValue("ItemNo", item.ItemCode, { shouldDirty: true, shouldValidate: true });
//             setValue("ProductDescription", item.ItemName || "", { shouldDirty: true, shouldValidate: true });
//             resetStore();
//           }
//           setItemSelectorOpen(false);
//         }}
//       />

//       <ConfirmationModal
//         open={showTypeConfirm}
//         onOpenChange={setShowTypeConfirm}
//         onConfirm={confirmTypeChange}
//         title="Change Document Type?"
//         description={pendingType === "bopotSpecial" ? "Changing to Special will delete all current lines. Do you want to proceed?" : "Changing type will update all existing lines. Do you want to proceed?"}
//         cancelText="No, keep lines"
//         confirmText={pendingType === "bopotSpecial" ? "Yes, delete lines" : "Yes, update all"}
//       />

//       <GenericModal
//         open={projectModalOpen}
//         onClose={() => setProjectModalOpen(false)}
//         data={projects}
//         isLoading={projectsLoading}
//         onSelect={(value) => {
//           const selectedProject = projects.find(
//             (project: any) => project.Code === value || project.code === value
//           );
//           if (!selectedProject) return;

//           const projectCode = selectedProject.Code || selectedProject.code || value;
//           setValue("Project", projectCode, { shouldDirty: true });
//           setProjectModalOpen(false);

//           if (linesCount > 0) {
//             setPendingProjectCode(projectCode);
//             setShowProjectConfirm(true);
//           }
//         }}
//         columns={[
//           { key: "Code", label: "Project Code" },
//           { key: "Name", label: "Project Name" },
//         ]}
//         title="Select Project"
//         getSelectValue={(item: any) => item.Code || item.code}
//       />

//       <ConfirmationModal
//         open={showProjectConfirm}
//         onOpenChange={setShowProjectConfirm}
//         onConfirm={() => {
//           if (pendingProjectCode) setAllLinesProject(pendingProjectCode);
//           setShowProjectConfirm(false);
//         }}
//         title="Update Existing Lines?"
//         description="Do you want to update existing rows with this project code?"
//         cancelText="No"
//         confirmText="Yes"
//       />
//     </div>
//   );
// }



/////////  OLD CODE ABOVE NEW CODE BELOW  /////////


import { useState, useEffect, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
import { usePRDDocConfig } from "./PRDDocumentLayout";
import { resolveDocAuthStatus } from "@/lib/approval/approvalHeaderBadge";
import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { Warehouse } from "@/types/warehouse/warehouse";
import { GenericModal } from "@/modals/GenericModal";
import { getBOMList, getDisassembleProductionOrders, getIssueForProduction, getProductionOrder, getReceiptFromProduction, getReleasedProductionOrders } from "@/api+/sap/production/productionService";
import { getItemsList } from "@/api+/sap/master-data/items";
import { DocumentType as SAPDocumentType } from "@/types/master/DocumentType";
import { Controller } from "react-hook-form";
import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
import { Item } from "@/types/sales/Item.type";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDocNavParams } from "@/lib/docNavParams";
import { getDocumentsList } from "@/api+/sap/common/documentService";
import { getDraftDocument } from "@/api+/sap/draft/draftService";
import { List } from "lucide-react";
import { useUDFStore } from "@/stores/useUDFStore";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { useBranchStore } from "@/stores/useBranchStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { getBusinessPartnerProjects } from "@/api+/sap/BusinessPartner/BPService";

const FormattedHeaderInput = ({ value, onChange, onBlur, placeholder, className, id }: any) => {
  const [localValue, setLocalValue] = useState(value ? value.toString() : "");

  useEffect(() => {
    if (document.activeElement !== document.getElementById(id)) {
      setLocalValue(value !== undefined && value !== null ? Number(value).toLocaleString() : "");
    }
  }, [value, id]);

  return (
    <Input
      id={id}
      type="number"
      className={className}
      value={value ?? ""}
      onChange={(e) => {
        const val = e.target.value;
        let numericVal = Number(val);
        if (!isNaN(numericVal)) {
          onChange(numericVal);
        }
      }}
      onBlur={() => {
        onBlur();
      }}
      placeholder={placeholder}
    />
  );
};

export function PRDDocumentHeader() {
  const {
    register,
    watch,
    setValue,
    control,
    getValues,
    formState: { errors },
  } = useFormContext();

  const [isLoading, setIsLoading] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [whsModalOpen, setWhsModalOpen] = useState(false);
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [showTypeConfirm, setShowTypeConfirm] = useState(false);
  const [pendingType, setPendingType] = useState<string | null>(null);
  const [dataList, setDataList] = useState<any[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [modalType, setModalType] = useState<"bom" | "order" | "list">("bom");
  const [isMultiBom, setIsMultiBom] = useState(false);
  const [docListModalOpen, setDocListModalOpen] = useState(false);
  const [documentsList, setDocumentsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listSkip, setListSkip] = useState(0);
  const [listHasMore, setListHasMore] = useState(true);
  const [listSearch, setListSearch] = useState("");
  const [selectedMultiBomHeader, setSelectedMultiBomHeader] = useState<any | null>(null);
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [loadedStatus, setLoadedStatus] = useState<string>("");
  const LIST_PAGE_SIZE = 20;

  const { loadFromDocument, warehouses, setWarehouses, loadFromBOM, recalculateFromHeader, reset: resetStore, selectedBOM, initialStatus, setBranch, setAllLinesProject } = useIFPRDDocument();
  const fieldAccess = useIFPRDDocument((s) => s.fieldAccess);
  const linesCount = useIFPRDDocument((s) => s.lines.length);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [showProjectConfirm, setShowProjectConfirm] = useState(false);
  const [pendingProjectCode, setPendingProjectCode] = useState<string | null>(null);

  const loadProjects = async () => {
    try {
      setProjectsLoading(true);
      const response = await getBusinessPartnerProjects();
      setProjects(response);
    } catch (error) {
      console.error("Failed to load projects:", error);
      setProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  };
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const { loadWarehouses } = useMasterDataStore();
  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");
  const docEntryForBranch = watch("DocEntry") || watch("AbsoluteEntry");
  const { allowMultiBom: allowMultiBomConfig } = useAuthStore();
  const config = usePRDDocConfig();
  const { allowedActions } = useDocumentRights(config.type);
  const docType = config.type;
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);
  const watchedPlannedQty = watch("PlannedQuantity");

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const docNav = useDocNavParams();
  const autoCreatedRef = useState(() => ({ current: false }))[0];
  const lastAutoNavKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const isDraft = (docNav.draft ?? searchParams.get("draft")) === "1";
    const draftEntryParam = docNav.draftEntry ?? searchParams.get("draftEntry") ?? "";
    const docEntryParam = docNav.docEntry ?? searchParams.get("docEntry") ?? "";

    if (!(isDraft && draftEntryParam) && !docEntryParam) return;

    const navKey = isDraft && draftEntryParam ? `draft:${draftEntryParam}` : `doc:${docEntryParam}`;
    if (lastAutoNavKeyRef.current === navKey) return;
    lastAutoNavKeyRef.current = navKey;

    if (isDraft && draftEntryParam) {
      const draftId = parseInt(draftEntryParam);
      if (!isNaN(draftId)) {
        loadDraftDoc(draftId);
      }
    } else if (docEntryParam) {
      setSearchValue(docEntryParam);
      fetchDocument(docEntryParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docNav.docEntry, docNav.draftEntry, docNav.draft, searchParams]);

  const loadDraftDoc = async (draftId: number) => {
    setIsLoading(true);
    try {
      const documentData = await getDraftDocument(draftId);
      if (documentData) {
        const resolvedDocument = await withResolvedPostedDocument(
          documentData as Record<string, unknown>,
          draftId
        );
        fetchUdfDefinitions(docType, true);
        loadFromDocument(resolvedDocument, docType);
        setValue("DocEntry", resolvedDocument.DocEntry || 0);
        setValue("DocNum", resolvedDocument.DocNum || 0);
        setValue("Comments", resolvedDocument.Comments || "");
        setValue("AuthorizationStatus", resolveDocAuthStatus(resolvedDocument));
        setValue("U_WP_ApprEngine", (resolvedDocument as any).U_WP_ApprEngine || "");
        setValue("U_WP_ApprStatus", (resolvedDocument as any).U_WP_ApprStatus || "");
        const draftBranch = (resolvedDocument.BPL_IDAssignedToInvoice ?? resolvedDocument.BPLId) as number | null;
        setValue("BPL_IDAssignedToInvoice", draftBranch);
        setBranch(draftBranch ?? null);
        useIFPRDDocument.getState().setLoadedDraftData(resolvedDocument);
        if (redirectIfWpGeneratedDraft(router, pathname, docType, resolvedDocument)) {
          return;
        }
      } else {
        toast.error(`Draft document ${draftId} not found.`);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to load draft document.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!docEntryForBranch && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
      setBranch(sessionDefaultBranch);
    }
  }, [docEntryForBranch, watchedBranch, sessionDefaultBranch, setValue, setBranch]);

  useEffect(() => {
    const fetchWarehouses = async () => {
      try {
        const res = await loadWarehouses();
        setWarehouses(res);
      } catch (error) {
        console.error("Failed to fetch warehouses", error);
      }
    };
    if (warehouses.length === 0) {
      fetchWarehouses();
    }
  }, [setWarehouses, warehouses.length, loadWarehouses]);

  const watchedWhs = watch("Warehouse");

  useEffect(() => {
    if (warehouses.length > 0) {
      if (!watchedWhs) {
        setValue("Warehouse", warehouses[0].WhsCode, { shouldDirty: true });
      }
    }
  }, [warehouses, watchedWhs, setValue]);

  useEffect(() => {
    if (watchedPlannedQty !== undefined) {
      recalculateFromHeader(Number(watchedPlannedQty));
    }
  }, [watchedPlannedQty]);

  const docNum = watch("DocNum");
  const absEntry = watch("AbsoluteEntry");

  useEffect(() => {
    if (!absEntry || Number(absEntry) === 0) {
      setLoadedStatus("");
    }
  }, [absEntry]);

  useEffect(() => {
    if (docNum) {
      setSearchValue(docNum.toString());
    }
  }, [docNum]);

  useEffect(() => {
    if (isMultiBom) {
      setValue("ProductionOrderType", "bopotSpecial", { shouldValidate: true });
    }
    else{
      setValue("ProductionOrderType", "bopotStandard", { shouldValidate: true });
    }

  }, [isMultiBom]);

  const getResourceName = (type: number) => {
    switch (type) {
      case SAPDocumentType.ProductionOrder: return "ProductionOrders";
      case SAPDocumentType.IssueForProduction: return "InventoryGenExits";
      case SAPDocumentType.ReceiptFromProduction: return "InventoryGenEntries";
      default: return "";
    }
  };

  const isSapBomRecord = (item: any) => {
    return Boolean(item?.TreeCode || item?.ProductDescription || Array.isArray(item?.ProductTreeLines));
  };

  const isMultiBomRecord = (item: any) => {
    return !isSapBomRecord(item) && Boolean(
      item?.U_PCode ||
      item?.U_Name ||
      item?.U_BOMCode ||
      item?.U_BOMName ||
      item?.Code ||
      item?.Name ||
      Array.isArray(item?.lines)
    );
  };

  const searchRequestIdRef = useRef(0);

  const fetchDocumentsList = async (isLoadMore = false, searchText?: string) => {
    const resourceName = getResourceName(docType);
    if (!resourceName) return;

    const requestId = ++searchRequestIdRef.current;
    const currentSkip = isLoadMore ? listSkip + LIST_PAGE_SIZE : 0;

    setIsLoadingList(true);
    try {
      const data = await getDocumentsList(resourceName, currentSkip, LIST_PAGE_SIZE, searchText);
      
      if (requestId !== searchRequestIdRef.current) return;

      const newDocs = (data || []).map((d: any) => ({
        ...d,
        // Fallbacks for Issue and Receipt to resolve empty Item columns
        ItemNo: d.ItemNo || d.U_ItemCode || d.ItemCode || (d.DocumentLines && d.DocumentLines[0]?.ItemCode) || "",
        ItemName: d.ProductDescription || d.U_ItemName || d.ItemName || (d.DocumentLines && d.DocumentLines[0]?.ItemDescription) || "",
        // Format SAP enums for nice display
        ProductionOrderStatus: d.ProductionOrderStatus?.replace("bopos", "") || d.ProductionOrderStatus,
        DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
      }));

      if (isLoadMore) {
        setDocumentsList(prev => [...prev, ...newDocs]);
        setListSkip(currentSkip);
      } else {
        setDocumentsList(newDocs);
        setListSkip(0);
      }

      setListHasMore(newDocs.length === LIST_PAGE_SIZE);
    } catch (error) {
      if (requestId === searchRequestIdRef.current) {
        toast.error("Failed to fetch documents list.");
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsLoadingList(false);
      }
    }
  };

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

  useEffect(() => {
    if (!docListModalOpen) {
      setDocumentsList([]);
      setListSearch("");
      setIsLoadingList(false);
      debouncedFetchDocumentsList.cancel();
    }
  }, [docListModalOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        setDocListModalOpen(true);
        fetchDocumentsList(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [docType, listSkip, listHasMore]);

  const fetchDocument = async (baseRef: string) => {
    var documentData: any;
    if (!baseRef) {
      toast.error("Invalid Document Number entered.");
      return;
    }

    useIFPRDDocument.getState().setLoadedDraftData(null);
    setIsLoading(true);
    try {
      if (docType === SAPDocumentType.IssueForProduction) {
        documentData = await getIssueForProduction(Number(baseRef));
      } else if (docType === SAPDocumentType.ProductionOrder) {
        documentData = await getProductionOrder(Number(baseRef));
      } else if (docType === SAPDocumentType.ReceiptFromProduction) {
        documentData = await getReceiptFromProduction(Number(baseRef));
      }

      if (documentData && (documentData.DocEntry || documentData.AbsoluteEntry)) {
        resetStore();
        loadFromDocument(documentData, docType);
        setValue("AuthorizationStatus", resolveDocAuthStatus(documentData));
        setValue("U_WP_ApprEngine", (documentData as any).U_WP_ApprEngine || "");
        const loadedBranch = documentData.BPL_IDAssignedToInvoice ?? documentData.BPLId ?? null;
        setValue("BPL_IDAssignedToInvoice", loadedBranch, { shouldDirty: true });
        setBranch(loadedBranch);
        // Map header fields to form
        if (docType === SAPDocumentType.ProductionOrder) {
          setValue("AbsoluteEntry", documentData.AbsoluteEntry, { shouldDirty: true });
          setValue("DocNum", documentData.DocumentNumber, { shouldDirty: true });
          setValue("ItemNo", documentData.ItemNo, { shouldDirty: true });
          setValue("Project", documentData.Project || documentData.ProjectCode || "", { shouldDirty: true });
          setValue("ProductDescription", documentData.ProductDescription, { shouldDirty: true });
          setValue("PlannedQuantity", documentData.PlannedQuantity, { shouldDirty: true });
          setValue("Warehouse", documentData.Warehouse, { shouldDirty: true });
          setValue("Priority", documentData.Priority, { shouldDirty: true });
          setValue("StartDate", documentData.StartDate?.split("T")[0], { shouldDirty: true });
          setValue("DueDate", documentData.DueDate?.split("T")[0], { shouldDirty: true });
          setValue("CreationDate", documentData.CreationDate?.split("T")[0], { shouldDirty: true });
          setValue("ProductionOrderType", documentData.ProductionOrderType, { shouldDirty: true });
          setValue("Remarks", documentData.Remarks, { shouldDirty: true });
          setValue("Comments", documentData.Remarks, { shouldDirty: true });
          setValue("PostingDate", documentData.PostingDate?.split("T")[0], { shouldDirty: true });

          setValue("DocNum", documentData.DocNum || documentData.DocumentNumber, { shouldDirty: true });
          setValue("DocEntry", documentData.DocEntry || documentData.AbsoluteEntry, { shouldDirty: true });
          setValue("AbsoluteEntry", documentData.AbsoluteEntry || documentData.DocEntry, { shouldDirty: true });
          setLoadedStatus(documentData.ProductionOrderStatus || "boposPlanned");
          setTimeout(() => {
            setValue("ProductionOrderStatus", documentData.ProductionOrderStatus, { shouldDirty: true });
          }, 100);
        } else {
          setValue("DocNum", documentData.DocNum || documentData.DocNumber, { shouldDirty: true });
          setValue("DocEntry", documentData.DocEntry || documentData.AbsoluteEntry, { shouldDirty: true });
          setValue("AbsoluteEntry", documentData.AbsoluteEntry || documentData.DocEntry, { shouldDirty: true });
          setValue("DocDate", documentData.DocDate?.split("T")[0], { shouldDirty: true });
          setValue("DocDueDate", documentData.DocDueDate?.split("T")[0], { shouldDirty: true });
          setValue("TaxDate", documentData.TaxDate?.split("T")[0], { shouldDirty: true });
          setValue("Comments", documentData.Comments, { shouldDirty: true });
          setValue("JournalMemo", documentData.JournalMemo, { shouldDirty: true });
        }

        fetchUdfDefinitions(docType, true);

        toast.success(`Document #${baseRef} loaded successfully.`);
      } else {
        resetStore();
        setLoadedStatus("");
        setValue("BPL_IDAssignedToInvoice", null, { shouldDirty: false });
        setValue("DocNum", 0, { shouldDirty: false });
        setValue("DocEntry", 0, { shouldDirty: false });
        setValue("AbsoluteEntry", 0, { shouldDirty: false });
        setValue("ItemNo", "", { shouldDirty: false });
        setValue("ProductDescription", "", { shouldDirty: false });
        setValue("Comments", "", { shouldDirty: false });
        setValue("JournalMemo", "", { shouldDirty: false });
        toast.info(`Document number ${baseRef} not found.`);
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        toast.info("Document not found.");
      } else {
        toast.error(error.message || "An error occurred while fetching the document.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchItems = async (isReset = true) => {
    const type = watch("ProductionOrderType");
    if (!isMultiBom && type === "bopotSpecial") {
      setItemSelectorOpen(true);
      return;
    }

    setIsLoadingItems(true);
    try {
      const currentSkip = isReset ? 0 : skip;
      let data = await getBOMList(isMultiBom, searchValue, currentSkip, 20);
      const fetchedCount = data.length;
      data = data.filter((item: any) => isMultiBom ? isMultiBomRecord(item) : isSapBomRecord(item));

      // Normalize Multi BOM structure: map 'lines' to 'ProductTreeLines' for the store
      if (isMultiBom && data.length > 0) {
        data = data.map((d: any) => ({
          ...d,
          ProductTreeLines: d.lines || []
        }));
      }

      if (isReset) {
        setDataList(data);
        setSkip(20);
      } else {
        setDataList((prev) => [...prev, ...data]);
        setSkip(currentSkip + 20);
      }
      setHasMore(fetchedCount === 20);
      setModalType("bom");
      setBomModalOpen(true);
    } catch (error) {
      toast.error("Failed to fetch data");
    } finally {
      setIsLoadingItems(false);
    }
  };

  const fetchOrders = async (isReset = true) => {
    setIsLoadingItems(true);
    try {
      const currentSkip = isReset ? 0 : skip;
      const productionOrderType = watch("ProductionOrderType");
      let data = [];
      if (productionOrderType === "bopotDisassembly") {
        data = await getDisassembleProductionOrders(currentSkip, 20);
      } else {
        data = await getReleasedProductionOrders(currentSkip, docType);
      }

      const originalLength = data.length;

      if (isReset) {
        setDataList(data);
        setSkip(20);
      } else {
        setDataList((prev) => [...prev, ...data]);
        setSkip(currentSkip + 20);
      }
      setHasMore(originalLength === 20);
      setModalType("order");
      setBomModalOpen(true);
    } catch (error) {
      toast.error("Failed to fetch orders");
    } finally {
      setIsLoadingItems(false);
    }
  };

  const handleSelectItem = (item: any) => {
    if (modalType === "order") {
      fetchDocument(item.DocumentNumber || item.DocNum);
      setBomModalOpen(false);
      return;
    }

    if (isMultiBom) {
      setSelectedMultiBomHeader(item);
      setVariantModalOpen(true);
    } else {
      const type = getValues("ProductionOrderType");
      if (type === "bopotSpecial") {
        setValue("ItemNo", item.ItemCode || item.ItemNo || "", { shouldDirty: true, shouldValidate: true });
        setValue("ProductDescription", item.ItemName || item.Dscription || item.ProductDescription || "", { shouldDirty: true, shouldValidate: true });
        resetStore();
      } else {
        const itemCode = item.TreeCode || item.ItemCode || item.U_PCode;
        const itemName = item.ProductDescription || item.ItemName || item.U_Name || "";
        setValue("ItemNo", itemCode, { shouldDirty: true, shouldValidate: true });
        setValue("ProductDescription", itemName, { shouldDirty: true, shouldValidate: true });
        const currentPlannedQty = watch("PlannedQuantity");
        const plannedQty = currentPlannedQty ? Number(currentPlannedQty) : 0;
        loadFromBOM(item, plannedQty);
      }
    }
    setBomModalOpen(false);
  };

  const handleSelectVariants = (selectedLines: any[]) => {
    if (!selectedMultiBomHeader) return;

    const itemCode = selectedMultiBomHeader.TreeCode || selectedMultiBomHeader.ItemCode || selectedMultiBomHeader.U_PCode;
    const itemName = selectedMultiBomHeader.ProductDescription || selectedMultiBomHeader.ItemName || selectedMultiBomHeader.U_Name || "";
    
    setValue("ItemNo", itemCode, { shouldDirty: true, shouldValidate: true });
    setValue("ProductDescription", itemName, { shouldDirty: true, shouldValidate: true });

    const currentPlannedQty = watch("PlannedQuantity");
    const plannedQty = currentPlannedQty ? Number(currentPlannedQty) : 0;

    // Create a modified BOM object with only selected lines
    const modifiedBOM = {
      ...selectedMultiBomHeader,
      ProductTreeLines: selectedLines.map(line => ({
        ...line,
        // Map fields if necessary for loadFromBOM
        ItemCode: line.ComponentCode || line.ItemCode,
        ItemName: line.ComponentName || line.ItemName,
        Quantity: line.Quantity || line.U_Qty
      }))
    };

    loadFromBOM(modifiedBOM, plannedQty);
    setVariantModalOpen(false);
    setSelectedMultiBomHeader(null);
  };

  const handleTypeChange = (newType: string) => {
    const currentItem = watch("ItemNo");
    if (currentItem) {
      setPendingType(newType);
      setShowTypeConfirm(true);
    } else {
      setValue("ProductionOrderType", newType, { shouldDirty: true });
    }
  };

  const confirmTypeChange = () => {
    if (!pendingType) return;
    setValue("ProductionOrderType", pendingType, { shouldDirty: true });

    if (pendingType === "bopotSpecial") {
      resetStore();
    } else if (selectedBOM) {
      const currentPlannedQty = watch("PlannedQuantity");
      loadFromBOM(selectedBOM, Number(currentPlannedQty || 0));
    }
    setShowTypeConfirm(false);
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-x-8 gap-y-1 lg:grid-cols-2">

        {config.headerFields.reference && hasFieldAccess("Ref2") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Reference</AppLabel>
            <Input
              type="text"
              {...register("Ref2")}
              className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none"
              placeholder="Enter Reference"
              disabled={initialStatus === "boposClosed"}
            />
          </div>
        )}

        {config.headerFields.docDate && hasFieldAccess("TaxDate") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">
              {docType === SAPDocumentType.ProductionOrder ? "Document Date" : "Posting Date"}
            </AppLabel>
            <Input type="date" {...register("TaxDate")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100" disabled={initialStatus === "boposClosed"} />
          </div>
        )}

        {config.headerFields.type && hasFieldAccess("ProductionOrderType") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Type</AppLabel>
            <Select
              onValueChange={handleTypeChange}
              value={watch("ProductionOrderType") || "bopotStandard"}
              disabled={!!watch("AbsoluteEntry")}
            >
              <SelectTrigger className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100">
                <SelectValue placeholder="Select Type" />
              </SelectTrigger>
              <SelectContent>
                {!isMultiBom && (
                  <SelectItem value="bopotStandard">Standard</SelectItem>
                )}
                <SelectItem value="bopotSpecial">Special</SelectItem>
                {!isMultiBom && (
                  <SelectItem value="bopotDisassembly">Disassembly</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        )}

        {config.headerFields.productNo && hasFieldAccess("ItemNo") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Product No.</AppLabel>
            <div className="flex items-center gap-2 flex-1 relative">
              <Input id="item-no-field" type="text" {...register("ItemNo")} className="h-7 min-w-[180px] max-w-[220px] bg-gray-100 text-gray-500 cursor-not-allowed" readOnly />
              <div className="flex w-full min-w-0 items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7 shrink-0 cursor-pointer rounded-md"
                  onClick={() => fetchItems(true)}
                  disabled={initialStatus === "boposClosed"}
                >
                  {isLoadingItems ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>

              {allowMultiBomConfig && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 bg-neutral-100 rounded-md border border-neutral-200 shrink-0">
                  <input
                    type="checkbox"
                    id="is-multi-bom"
                    className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600 cursor-pointer"
                    checked={isMultiBom}
                    onChange={(e) => setIsMultiBom(e.target.checked)}
                  />
                  <label htmlFor="is-multi-bom" className="text-[9px] font-bold text-neutral-600 cursor-pointer uppercase tracking-tighter whitespace-nowrap">
                    M-BOM
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {config.headerFields.search && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <div className="w-28 shrink-0 text-xs font-semibold text-slate-700" /> 
            <div className="flex items-center gap-2 flex-1">
              <Input
                type="text"
                className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    fetchDocument(searchValue);
                  }
                }}
                placeholder="Search DocNum..."
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer rounded-md"
                onClick={() => fetchDocument(searchValue)}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black" />
                ) : (
                  <Search className="h-4 w-4 text-black" />
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer rounded-md"
                onClick={() => {
                  setDocListModalOpen(true);
                  fetchDocumentsList(false);
                }}
                title="List documents (Ctrl+F)"
              >
                {isLoadingList ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black" />
                ) : (
                  <List className="h-4 w-4 text-black" />
                )}
              </Button>
            </div>
          </div>
        )}

        {config.headerFields.productDescription && hasFieldAccess("ProductDescription") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Description</AppLabel>
            <Input type="text" {...register("ProductDescription")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none cursor-not-allowed" readOnly />
          </div>
        )}

        {config.headerFields.status && hasFieldAccess("ProductionOrderStatus") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Status</AppLabel>
            <Controller
              name="ProductionOrderStatus"
              control={control}
              defaultValue="boposPlanned"
              render={({ field }) => (
                <Select
                  onValueChange={(val) => {
                    if (val === "boposClosed" && !allowedActions.includes("CloseDocument")) {
                      toast.error("You don't have rights to close document. Contact Portal Administration.");
                      return;
                    }
                    field.onChange(val);
                  }}
                  value={field.value || "boposPlanned"}
                  disabled={initialStatus === "boposClosed"}
                >
                  <SelectTrigger className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100">
                    <SelectValue placeholder="Select Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {!loadedStatus && (
                      <>
                        <SelectItem value="boposPlanned">Planned</SelectItem>
                        <SelectItem value="boposReleased">Released</SelectItem>
                      </>
                    )}
                    {loadedStatus === "boposPlanned" && (
                      <>
                        <SelectItem value="boposPlanned">Planned</SelectItem>
                        <SelectItem value="boposReleased">Released</SelectItem>
                      </>
                    )}
                    {loadedStatus === "boposReleased" && (
                      <>
                        <SelectItem value="boposReleased">Released</SelectItem>
                        <SelectItem value="boposClosed">Closed</SelectItem>
                      </>
                    )}
                    {loadedStatus === "boposClosed" && (
                      <SelectItem value="boposClosed">Closed</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        )}

        {config.headerFields.plannedQuantity && hasFieldAccess("PlannedQuantity") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Planned Qty</AppLabel>
            <Controller
              name="PlannedQuantity"
              control={control}
              render={({ field: { value, onChange, onBlur } }) => (
                <FormattedHeaderInput
                  id="planned-qty-input"
                  value={value}
                  onChange={onChange}
                  onBlur={onBlur}
                  disabled={initialStatus === "boposClosed"}
                  className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
                  placeholder="Enter Planned Qty"
                />
              )}
            />
          </div>
        )}

        {config.headerFields.warehouse && hasFieldAccess("Warehouse") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Warehouse</AppLabel>
            <div className="flex items-center gap-2 flex-1">
              <Input
                type="text"
                className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none cursor-not-allowed"
                value={watch("Warehouse") || ""}
                disabled={initialStatus === "boposClosed"}
                readOnly
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer rounded-md"
                onClick={() => setWhsModalOpen(true)}
                disabled={initialStatus === "boposClosed"}
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {config.headerFields.priority && hasFieldAccess("Priority") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Priority</AppLabel>
            <Input type="number" {...register("Priority")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none cursor-not-allowed" readOnly />
          </div>
        )}

        {config.headerFields.project && hasFieldAccess("HeaderProject") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Project</AppLabel>
            <div className="flex items-center gap-2 flex-1">
              <Input
                type="text"
                className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none cursor-not-allowed"
                value={watch("Project") || ""}
                disabled
                readOnly
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer rounded-md"
                onClick={() => {
                  loadProjects();
                  setProjectModalOpen(true);
                }}
                disabled={initialStatus === "boposClosed"}
              >
                {projectsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        )}

        {config.headerFields.orderDate && hasFieldAccess("CreationDate") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Order Date</AppLabel>
            <Input type="date" {...register("CreationDate")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100" disabled={!!docNum} />
          </div>
        )}

        {config.headerFields.startDate && hasFieldAccess("StartDate") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Start Date</AppLabel>
            <Input type="date" {...register("StartDate")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100" disabled={!!docNum} />
          </div>
        )}

        {config.headerFields.dueDate && hasFieldAccess("DueDate") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Due Date</AppLabel>
            <Input type="date" {...register("DueDate")} className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none" />
          </div>
        )}

        {config.headerFields.branch && multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 px-0 text-xs font-semibold text-slate-700">Branch</AppLabel>
            <Select
              value={watchedBranch ? String(watchedBranch) : ""}
              onValueChange={(val) => {
                setValue("BPL_IDAssignedToInvoice", Number(val), { shouldDirty: true });
                setBranch(Number(val));
              }}
              disabled={initialStatus === "boposClosed"}
            >
              <SelectTrigger className="h-7 min-w-0 flex-1 rounded-sm border bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100">
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {assignedBranches.map((b) => (
                    <SelectItem key={b.BPLID} value={String(b.BPLID)}>
                      {b.BPLName}
                      {b.Disabled === "tYES" ? " (Inactive)" : ""}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}



      </div>

      <GenericModal
        title="Select Warehouse"
        open={whsModalOpen}
        onClose={() => setWhsModalOpen(false)}
        onSelect={(wh: Warehouse) => {
          setValue("Warehouse", wh.WhsCode, { shouldDirty: true });
          setWhsModalOpen(false);
        }}
        data={warehouses}
        columns={[
          { key: "WhsCode", label: "Warehouse Code" },
          { key: "WhsName", label: "Warehouse Name" },
        ]}
        getSelectValue={(item) => item}
      />
      
      <GenericModal
        title="Select Variants (Multi BOM)"
        open={variantModalOpen}
        onClose={() => setVariantModalOpen(false)}
        onSelect={handleSelectVariants}
        data={selectedMultiBomHeader?.ProductTreeLines || []}
        columns={[
          { key: "ComponentCode", label: "Variant Code" },
          { key: "ComponentName", label: "Variant Name" },
          { key: "Quantity", label: "Qty" },
        ]}
        getSelectValue={(item) => item}
        multiple={true}
      />

      <GenericModal
        title={
          modalType === "order"
            ? "Select Production Order"
            : (!isMultiBom && watch("ProductionOrderType") === "bopotSpecial")
              ? "Select Item"
              : isMultiBom
                ? "Select Bill of Materials (Multi BOM)"
                : "Select Bill of Materials"
        }
        open={bomModalOpen}
        onClose={() => setBomModalOpen(false)}
        onSelect={handleSelectItem}
        data={dataList}
        columns={
          modalType === "order"
            ? [
              { key: "DocumentNumber", label: "Doc Num" },
              { key: "ItemNo", label: "Item No" },
              { key: "ProductionOrderType", label: "Type" },
              { key: "PlannedQuantity", label: "Qty" },
            ]
            : (!isMultiBom && watch("ProductionOrderType") === "bopotSpecial")
            ? [
                { key: "ItemCode", label: "Item No" },
                { key: "ItemName", label: "Description" },
              ]
              : isMultiBom
                ? [
                  { key: "U_PCode", label: "Item No" },
                  { key: "U_Name", label: "Description" },
                ]
                : [
                  { key: "TreeCode", label: "Item No" },
                  { key: "ProductDescription", label: "Description" },
                ]
        }
        getSelectValue={(item) => item}
        isLoading={isLoadingItems}
        onLoadMore={() => modalType === "order" ? fetchOrders(false) : fetchItems(false)}
        hasMore={hasMore}
      />

      <GenericModal
        title={`Select ${getResourceName(docType).replace(/([A-Z])/g, ' $1').trim()}`}
        open={docListModalOpen}
        onClose={() => setDocListModalOpen(false)}
        onSelect={(val) => {
          debouncedFetchDocumentsList.cancel();
          setDocListModalOpen(false);
          fetchDocument(val.toString());
        }}
        data={documentsList}
        getSelectValue={(item) => item.DocNum || item.DocumentNumber}
        columns={
          docType === SAPDocumentType.ProductionOrder
            ? [
              { key: "DocumentNumber", label: "Doc Num" },
              { key: "ItemNo", label: "Item No" },
              { key: "PlannedQuantity", label: "Qty" },
              { key: "ProductionOrderStatus", label: "Status" },
              { key: "PostingDate", label: "Date" },
            ]
            : [
              { key: "DocNum", label: "Doc Num" },
              { key: "ItemNo", label: "Item No" },
              { key: "ItemName", label: "Item Name" },
              { key: "Comments", label: "Comments" },
              { key: "DocumentStatus", label: "Status" },
              { key: "DocDate", label: "Date" },
            ]
        }
        isLoading={isLoadingList}
        onLoadMore={() => fetchDocumentsList(true, listSearch)}
        hasMore={listHasMore}
        onSearch={(value) => {
          setListSearch(value);
          setDocumentsList([]);
          setListSkip(0);
          setIsLoadingList(true);
          debouncedFetchDocumentsList(value);
        }}
        searchValue={listSearch}
      />

      <ItemSelectorDialog
        open={itemSelectorOpen}
        multiple={false}
        itemUsage="inventory"
        onClose={() => setItemSelectorOpen(false)}
        onSelectItems={(items: Item[]) => {
          if (items.length > 0) {
            const item = items[0];
            setValue("ItemNo", item.ItemCode, { shouldDirty: true, shouldValidate: true });
            setValue("ProductDescription", item.ItemName || "", { shouldDirty: true, shouldValidate: true });
            resetStore();
          }
          setItemSelectorOpen(false);
        }}
      />

      <ConfirmationModal
        open={showTypeConfirm}
        onOpenChange={setShowTypeConfirm}
        onConfirm={confirmTypeChange}
        title="Change Document Type?"
        description={pendingType === "bopotSpecial" ? "Changing to Special will delete all current lines. Do you want to proceed?" : "Changing type will update all existing lines. Do you want to proceed?"}
        cancelText="No, keep lines"
        confirmText={pendingType === "bopotSpecial" ? "Yes, delete lines" : "Yes, update all"}
      />

      <GenericModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        data={projects}
        isLoading={projectsLoading}
        onSelect={(value) => {
          const selectedProject = projects.find(
            (project: any) => project.Code === value || project.code === value
          );
          if (!selectedProject) return;

          const projectCode = selectedProject.Code || selectedProject.code || value;
          setValue("Project", projectCode, { shouldDirty: true });
          setProjectModalOpen(false);

          if (linesCount > 0) {
            setPendingProjectCode(projectCode);
            setShowProjectConfirm(true);
          }
        }}
        columns={[
          { key: "Code", label: "Project Code" },
          { key: "Name", label: "Project Name" },
        ]}
        title="Select Project"
        getSelectValue={(item: any) => item.Code || item.code}
      />

      <ConfirmationModal
        open={showProjectConfirm}
        onOpenChange={setShowProjectConfirm}
        onConfirm={() => {
          if (pendingProjectCode) setAllLinesProject(pendingProjectCode);
          setShowProjectConfirm(false);
        }}
        title="Update Existing Lines?"
        description="Do you want to update existing rows with this project code?"
        cancelText="No"
        confirmText="Yes"
      />
    </div>
  );
}
