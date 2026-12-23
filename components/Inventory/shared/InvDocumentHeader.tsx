// import { useState, useEffect, useRef } from "react";
// import { useFormContext } from "react-hook-form";
// import { useSalesDocument } from "@/stores/sales/useSalesDocument";
// import { toast } from "sonner";
// import { Input } from "@/components/ui/input";
// import { AppLabel } from "@/components/Custom/AppLabel";
// import { Button } from "@/components/ui/button";
// import { Loader2, Search } from "lucide-react";
// import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
// import { List } from "lucide-react";
// import { useSearchParams, useRouter, usePathname } from "next/navigation";
// import { useDocNavParams } from "@/lib/docNavParams";
// import { getDocumentsList } from "@/api+/sap/common/documentService";
// import { BusinessPartner } from "@/types/sales/businessPartner.type";
// import { useInvDocConfig } from "./InvDocumentLayout";
// import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
// import { Warehouse } from "@/types/warehouse/warehouse";
// import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
// import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
// import { getGoodIssue, getGoodIssueList, getInventoryTransfer, getInventoryTransferRequest, closeInventoryTransferRequest } from "@/api+/sap/inventory/inventoryService";
// import { useDocumentRights } from "@/hooks/useDocumentRights";
// import { getDraftDocument } from "@/api+/sap/draft/draftService";
// import { GenericModal } from "@/modals/GenericModal";
// import { ConfirmationModal } from "@/modals/ConfirmationModal";
// import { DocumentType } from "@/types/master/DocumentType";
// import { useUDFStore } from "@/stores/useUDFStore";
// import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
// import { getSapErrorMessage } from "@/lib/errorHelper";
// import { useBranchStore } from "@/stores/useBranchStore";
// import { useApprovalSettings } from "@/hooks/useApprovalSettings";
// import { hydrateLineAllocations } from "@/lib/sap/helpers/hydrateLineAllocations";
// import { resolveDocAuthStatus } from "@/lib/approval/approvalHeaderBadge";
// import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";

// const statusMap: Record<string, string> = {
//   bost_Open: "Open",
//   bost_Close: "Closed",
// };

// export function InvDocumentHeader() {
//   const {
//     register,
//     watch,
//     setValue,
//     formState: { errors },
//   } = useFormContext();

//   const [modalOpen, setModalOpen] = useState(false);
//   const [fromWhsModalOpen, setFromWhsModalOpen] = useState(false);
//   const [toWhsModalOpen, setToWhsModalOpen] = useState(false);
//   const [businessPartners, setBusinessPartners] = useState<BusinessPartner[]>([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const {
//     lines,
//     customer,
//     setCustomer,
//     loadFromDocument,
//     DocEntry,
//     updateAllLinesWarehouse,
//     fromWarehouse,
//     toWarehouse,
//     docDate,
//     setFromWarehouse,
//     setToWarehouse,
//     setDocDate,
//     comments,
//     setComments,
//     journalMemo,
//     setJournalMemo,
//     fieldAccess,
//   } = useInventoryDocument();
//   const hasFieldAccess = (f: string) => fieldAccess.includes(f);
//   const loadWarehouses = useMasterDataStore((s) => s.loadWarehouses);
//   const rawWarehouses = useMasterDataStore((s) => s.rawWarehouses);
//   const [localWarehouses, setLocalWarehouses] = useState<Warehouse[]>([]);
//   const warehouses: Warehouse[] = rawWarehouses.length > 0 ? rawWarehouses : localWarehouses;

//   const docNum = watch("DocNum");
//   const [docNumSearch, setDocNumSearch] = useState("");
//   const [docListModalOpen, setDocListModalOpen] = useState(false);
//   const [documentsList, setDocumentsList] = useState<any[]>([]);
//   const [isLoadingList, setIsLoadingList] = useState(false);
//   const [listSkip, setListSkip] = useState(0);
//   const listSkipRef = useRef(0);
//   const [listHasMore, setListHasMore] = useState(true);
//   const listHasMoreRef = useRef(true);
//   const [listSearch, setListSearch] = useState("");
//   const LIST_PAGE_SIZE = 20;
//   const abortControllerRef = useRef<AbortController | null>(null);
//   const isFetchingRef = useRef(false);
//   const watchedStatus = watch("DocStatus") || "bost_Open";
//   const config = useInvDocConfig();
//   const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);
//   const [syncDialog, setSyncDialog] = useState<{
//     open: boolean;
//     type: "from" | "to" | null;
//     value: string;
//   }>({ open: false, type: null, value: "" });

//   const { allowedActions } = useDocumentRights(config.type);
//   const [closeModalOpen, setCloseModalOpen] = useState(false);
//   const [isClosing, setIsClosing] = useState(false);
//   const isLoadedDocument = !!DocEntry && DocEntry > 0;
//   const isHeaderDisabled = isLoadedDocument && watchedStatus === "bost_Close";
//   const canChangeStatus = isLoadedDocument && !isClosing && watchedStatus === "bost_Open";
//   const { assignedBranches, sessionDefaultBranch } = useBranchStore();
//   const { multiBranchEnabled } = useApprovalSettings();
//   const watchedBranch = watch("BPL_IDAssignedToInvoice");

//   useEffect(() => {
//     const branchWhs = toWarehouse || fromWarehouse;
//     const derivedBranch = warehouses.find(
//       (w: any) => (w.WhsCode || w.WarehouseCode) === branchWhs
//     )?.BPLid;
//     const branchUnset = watchedBranch === undefined || watchedBranch === null;
//     if (derivedBranch !== undefined && derivedBranch !== null) {
//       if (derivedBranch !== watchedBranch) {
//         setValue("BPL_IDAssignedToInvoice", derivedBranch);
//       }
//     } else if (!isLoadedDocument && branchUnset && sessionDefaultBranch !== null && sessionDefaultBranch !== undefined) {
//       setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
//     }
//   }, [toWarehouse, fromWarehouse, warehouses, watchedBranch, isLoadedDocument, sessionDefaultBranch, setValue]);

//   const closeDocumentByType = (type: number, entry: number) => {
//     switch (type) {
//       case DocumentType.InvTransferReq: return closeInventoryTransferRequest(entry);
//       default: return Promise.reject(new Error("Close is not supported for this document type"));
//     }
//   };

//   const handleCloseDocument = async (entry: number) => {
//     if (isClosing) return;
//     if (!allowedActions.includes("CloseDocument")) {
//       toast.error("You don't have rights to close document. Contact Portal Administration.");
//       setCloseModalOpen(false);
//       return;
//     }
//     setIsClosing(true);
//     setValue("DocStatus", "bost_Close");
//     try {
//       await closeDocumentByType(config.type, entry);
//       toast.success("Document closed successfully");
//     } catch (error: any) {
//       setValue("DocStatus", "bost_Open");
//       toast.error(error?.response?.data?.error || "Failed to close document");
//     } finally {
//       setIsClosing(false);
//       setCloseModalOpen(false);
//     }
//   };

//   const searchParams = useSearchParams();
//   const router = useRouter();
//   const pathname = usePathname();
//   const docNav = useDocNavParams();
//   const autoCreatedRef = useRef(false);
//   const lastAutoNavKeyRef = useRef<string | null>(null);

//   useEffect(() => {
//     const fetchWarehouses = async () => {
//       try {
//         const res = await loadWarehouses();
//         setLocalWarehouses(res);
//       } catch (error) {
//         console.error("Failed to fetch warehouses", error);
//       }
//     };
//     fetchWarehouses();
//   }, [loadWarehouses]);

//   useEffect(() => {
//     const currentState = useInventoryDocument.getState();
//     if (currentState.isCopyingTo) return;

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
//       setDocNumSearch(docEntryParam);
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
//         fetchUdfDefinitions(config.type, true);
//         applyDocumentData(resolvedDocument, config.type);

//         useInventoryDocument.getState().setLoadedDraftData(resolvedDocument);
//         if (redirectIfWpGeneratedDraft(router, pathname, config.type, resolvedDocument)) {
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

//   const fromWhs = watch("FromWarehouse");
//   const toWhs = watch("ToWarehouse");

//   useEffect(() => {
//     const currentState = useInventoryDocument.getState();
//     if (currentState.isCopyingTo) return;
//     const first = warehouses.length > 0
//       ? (warehouses[0].WhsCode || (warehouses[0] as any).WarehouseCode)
//       : "";
//     if (!first) return;
//     if (!fromWarehouse) {
//       setFromWarehouse(first);
//     }
//     if (!toWarehouse) {
//       setToWarehouse(first);
//     }
//   }, [warehouses, fromWarehouse, toWarehouse, setFromWarehouse, setToWarehouse]);

//   useEffect(() => {
//     if (docNum) {
//       setDocNumSearch(docNum.toString());
//     } else {
//       // DocNum was reset (new blank document) — clear the search field
//       setDocNumSearch("");
//     }
//   }, [docNum]);

//   const getResourceName = (type: number) => {
//     switch (type) {
//       case DocumentType.InvTransfer: return "StockTransfers";
//       case DocumentType.InvTransferReq: return "InventoryTransferRequests";
//       case DocumentType.GoodIssue: return "GoodIssues";
//       default: return "";
//     }
//   };

//   const searchRequestIdRef = useRef(0);

//   const fetchDocumentsList = async (isLoadMore = false, searchText?: string) => {
//     const resourceName = getResourceName(config.type);
//     if (!resourceName) return;

//     setIsLoadingList(true);
//     try {
//       const currentSkip = isLoadMore ? listSkipRef.current + LIST_PAGE_SIZE : 0;
//       let rawList: any[] = [];
//       let hasMore = false;

//       if (config.type === DocumentType.GoodIssue) {
//         const page = await getGoodIssueList(currentSkip, LIST_PAGE_SIZE, searchText);
//         rawList = page.value;
//         hasMore = page.hasMore;
//       } else {
//         rawList = await getDocumentsList(resourceName, currentSkip, LIST_PAGE_SIZE, searchText);
//         hasMore = rawList.length === LIST_PAGE_SIZE;
//       }

//       if (isLoadMore) {
//         setListSkip(currentSkip);
//         listSkipRef.current = currentSkip;
//       } else {
//         setListSkip(0);
//         listSkipRef.current = 0;
//       }

//       const newDocs = (rawList || []).map((d: any) => ({
//         ...d,
//         DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
//       }));

//       if (isLoadMore) {
//         setDocumentsList(prev => [...prev, ...newDocs]);
//       } else {
//         setDocumentsList(newDocs);
//       }

//       setListHasMore(hasMore);
//       listHasMoreRef.current = hasMore;
//     } catch (error: any) {
//       const message = getSapErrorMessage(error);
//       toast.error(message || "Failed to fetch documents list.");
//     } finally {
//       setIsLoadingList(false);
//     }
//   };

//   const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
//     fetchDocumentsList(false, val);
//   }, 400);

//   useEffect(() => {
//     if (!docListModalOpen) {
//       setDocumentsList([]);
//       setIsLoadingList(false);
//       setListSearch("");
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
//   }, [config.type]);

//   const handleSelectBP = (bp: BusinessPartner) => {
//     setCustomer(bp);
//     setValue("CardCode", bp.CardCode, { shouldDirty: true });
//     setValue("CardName", bp.CardName, { shouldDirty: true });
//     setModalOpen(false);
//   };

//   const fetchDocument = async (overrideNum?: string) => {
//     const rawNum = overrideNum || docNumSearch;
//     const docNumInt = parseInt(rawNum);
//     if (isNaN(docNumInt) || docNumInt <= 0) {
//       toast.error("Please enter a valid document number to load.");
//       return;
//     }

//     setDocNumSearch(docNumInt.toString());
//     useInventoryDocument.getState().setLoadedDraftData(null);
//     setIsLoading(true);

//     try {
//       let documentData;
//       if (config.type === DocumentType.InvTransferReq) {
//         documentData = await getInventoryTransferRequest(docNumInt);
//       } else if (config.type === DocumentType.InvTransfer) {
//         documentData = await getInventoryTransfer(docNumInt);
//       } else if (config.type === DocumentType.GoodIssue) {
//         documentData = await getGoodIssue(docNumInt);
//       } 

//       if (documentData) {
//         fetchUdfDefinitions(config.type, true);
//         applyDocumentData(documentData, config.type);
//       } else {
//         toast.error("Document not found.");
//       }
//     } catch (error: any) {
//       if (error.response?.status === 404) {
//         toast.info("Document not found.");
//       } else {
//         const message = getSapErrorMessage(error);
//         toast.error(message || "An error occurred while fetching the document.");
//       }
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const applyDocumentData = (documentData: any, type: number) => {
//     setValue("DocEntry", documentData.DocEntry || 0);
//     setValue("DocNum", documentData.DocNum || 0);
//     const dateStr = documentData.TaxDate ? documentData.TaxDate.split("T")[0] : "";
//     setValue("DocDate", dateStr);
//     setValue("TaxDate", dateStr);
//     setValue("DocDueDate", dateStr);
//     setValue("CardCode", documentData.CardCode || "");
//     setValue("CardName", documentData.CardName || "");
//     setValue("FromWarehouse", documentData.FromWarehouse || "");
//     setValue("ToWarehouse", documentData.ToWarehouse || "");
//     setValue("Comments", documentData.Comments || "");
//     setValue("JournalMemo", documentData.JournalMemo || "");
//     setDocDate(dateStr);
//     setCustomer(documentData.CardCode ? { CardCode: documentData.CardCode, CardName: documentData.CardName || "" } : null);
//     setComments(documentData.Comments || "");
//     setFromWarehouse(documentData.FromWarehouse || "");
//     setToWarehouse(documentData.ToWarehouse || "");
//     setJournalMemo(documentData.JournalMemo || "");
//     setValue("DocStatus", documentData.DocumentStatus);
//     setValue("BPL_IDAssignedToInvoice", documentData.BPL_IDAssignedToInvoice ?? documentData.BPLId);
//     setValue("AuthorizationStatus", resolveDocAuthStatus(documentData));
//     setValue("U_WP_ApprEngine", (documentData as any).U_WP_ApprEngine || "");
//     setValue("U_WP_ApprStatus", (documentData as any).U_WP_ApprStatus || "");

//     const isCopy = type !== config.type;
//     loadFromDocument(documentData, type, isCopy);
//     if (isCopy) {
//       setValue("DocEntry", 0);
//       setValue("DocNum", 0);
//       setValue("AuthorizationStatus", "");
//     } else if (Number(documentData.DocEntry) > 0) {
//       // SL GET omits line SerialNumbers/BatchNumbers — pull allocations from SAP.
//       void hydrateLineAllocations(
//         config.type,
//         Number(documentData.DocEntry),
//         useInventoryDocument.getState().lines,
//         (patch) => {
//           useInventoryDocument.setState((s) => ({
//             lines: s.lines.map((line, idx) => {
//               const key = (line as any).LineNum ?? idx;
//               return patch.has(key) ? { ...line, ...patch.get(key) } : line;
//             }),
//           }));
//         }
//       );
//     }
//     toast.success(`Document loaded successfully.`);
//   }

//   return (
//     <div className="flex flex-col lg:flex-row gap-4">
//       <div className="flex flex-col gap-2 w-full lg:w-1/2">
//         {config.type !== DocumentType.GoodIssue && hasFieldAccess("CardCode") && (
//           <div className="flex items-center gap-3">
//             <AppLabel className="w-28 shrink-0">CustomerFDF</AppLabel>
//             <div className="flex items-center gap-2">
//               <Input
//                 type="text"
//                 value={customer?.CardCode || ""}
//                 className="h-8 w-56 pr-10"
//                 placeholder="Card Code"
//                 readOnly
//               />
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 disabled={DocEntry > 0}
//                 onClick={() => {
//                   setModalOpen(true);
//                 }}
//               >
//                 <Search className="h-5 w-5" />
//               </Button>
//             </div>
//           </div>
//         )}

//         {config.type !== DocumentType.GoodIssue && hasFieldAccess("CardName") && (
//           <div className="flex items-center gap-3 w-full">
//             <AppLabel className="w-28 shrink-0">Name</AppLabel>
//             <Input
//               type="text"
//               value={customer?.CardName || ""}
//               className="h-8 w-56"
//               placeholder="Card Name"
//               readOnly
//             />
//           </div>
//         )}

//         {multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && (
//         <div className="flex items-center gap-3 w-full">
//           <AppLabel className="w-28 shrink-0">Branch</AppLabel>
//           <Select
//             value={watchedBranch ? String(watchedBranch) : ""}
//             onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
//             disabled={isHeaderDisabled}
//           >
//             <SelectTrigger className="w-56">
//               <SelectValue placeholder="Select branch" />
//             </SelectTrigger>

//             <SelectContent>
//               <SelectGroup>
//                 <SelectLabel>Select Branch</SelectLabel>
//                 {assignedBranches.map((b) => (
//                   <SelectItem key={b.BPLID} value={String(b.BPLID)}>
//                     {b.BPLName}
//                     {b.Disabled === "tYES" ? " (Inactive)" : ""}
//                   </SelectItem>
//                 ))}
//               </SelectGroup>
//             </SelectContent>
//           </Select>
//         </div>
//         )}

//         {config.type !== DocumentType.GoodIssue && hasFieldAccess("FromWarehouse") && (
//           <div className="flex items-center gap-3 w-full">
//             <AppLabel className="w-28 shrink-0">From Warehouse</AppLabel>
//             <div className="flex items-center gap-2">
//               <Input
//                 type="text"
//                 value={fromWarehouse}
//                 className="h-8 w-56 bg-gray-100 text-gray-500 cursor-not-allowed"
//                 readOnly
//               />
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 disabled={DocEntry > 0}
//                 onClick={() => setFromWhsModalOpen(true)}
//               >
//                 <Search className="h-5 w-5" />
//               </Button>
//             </div>
//           </div>
//         )}

//         {config.type !== DocumentType.GoodIssue && hasFieldAccess("ToWarehouse") && (
//           <div className="flex items-center gap-3 w-full">
//             <AppLabel className="w-28 shrink-0">To Warehouse</AppLabel>
//             <div className="flex items-center gap-2">
//               <Input
//                 type="text"
//                 value={toWarehouse}
//                 className="h-8 w-56 bg-gray-100 text-gray-500 cursor-not-allowed"
//                 readOnly
//               />
//               <Button
//                 type="button"
//                 variant="outline"
//                 size="icon"
//                 className="h-8 w-8 cursor-pointer"
//                 disabled={DocEntry > 0}
//                 onClick={() => setToWhsModalOpen(true)}
//               >
//                 <Search className="h-5 w-5" />
//               </Button>
//             </div>
//           </div>
//         )}

//       </div>

//       <div className="flex flex-col gap-2 w-full lg:w-1/2">
//         <div className="flex flex-col gap-2 items-end">
//           <div className="flex items-center gap-1">
//             <Input
//               type="text"
//               placeholder="Search document..."
//               className="h-8 w-47"
//               value={docNumSearch}
//               onChange={(e) => setDocNumSearch(e.target.value)}
//               onKeyDown={(e) => {
//                 if (e.key === "Enter") {
//                   e.preventDefault();
//                   fetchDocument(docNumSearch);
//                 }
//               }}
//             />
//             <Button
//               type="button"
//               variant="outline"
//               size="icon"
//               className="h-8 w-8 cursor-pointer"
//               onClick={() => fetchDocument(docNumSearch)}
//             >
//               {isLoading ? (
//                 <Loader2 className="h-5 w-5 animate-spin" />
//               ) : (
//                 <Search className="h-5 w-5" />
//               )}
//             </Button>
//             <Button
//               type="button"
//               variant="outline"
//               size="icon"
//               className="h-8 w-8 cursor-pointer"
//               onClick={() => {
//                 setDocListModalOpen(true);
//                 fetchDocumentsList(false);
//               }}
//               title="List documents (Ctrl+F)"
//             >
//               {isLoadingList ? (
//                 <Loader2 className="h-5 w-5 animate-spin" />
//               ) : (
//                 <List className="h-5 w-5" />
//               )}
//             </Button>
//           </div>
//         </div>

//         {config.type === DocumentType.InvTransferReq && (
//           <div className="flex justify-end items-center gap-3 w-full">
//             <AppLabel className="w-28 shrink-0 text-right">Status</AppLabel>
//             <Select
//               value={watchedStatus}
//               onValueChange={(val) => {
//                 if (val === "bost_Close") {
//                   setCloseModalOpen(true);
//                 } else {
//                   setValue("DocStatus", val);
//                 }
//               }}
//               disabled={!canChangeStatus}
//             >
//               <SelectTrigger className="h-8 w-56">
//                 <SelectValue placeholder="Select status" />
//               </SelectTrigger>
//               <SelectContent>
//                 <SelectGroup>
//                   <SelectLabel>Select Status</SelectLabel>
//                   {Object.entries(statusMap).map(([key, label]) => (
//                     <SelectItem key={key} value={key}>
//                       {label}
//                     </SelectItem>
//                   ))}
//                 </SelectGroup>
//               </SelectContent>
//             </Select>
//           </div>
//         )}

//         {hasFieldAccess("DocDate") && (
//         <div className="flex justify-end items-center gap-3 w-full">
//           <AppLabel className="w-28 shrink-0 text-right">Document Date</AppLabel>
//           <Input
//             type="date"
//             value={docDate}
//             onChange={(e) => {
//               setDocDate(e.target.value);
//               setValue("DocDate", e.target.value);
//               setValue("TaxDate", e.target.value);
//             }}
//             className="h-8 w-56"
//             disabled={DocEntry > 0}
//           />
//         </div>
//         )}
//       </div>

//       <BusinessPartnerSelectorDialog
//         open={modalOpen}
//         onClose={() => setModalOpen(false)}
//         onSelect={(bp) => {
//           handleSelectBP(bp);
//           setModalOpen(false);
//         }}
//       />

//       <GenericModal
//         title={`Select ${getResourceName(config.type).replace(/([A-Z])/g, ' $1').trim()}`}
//         open={docListModalOpen}
//         onClose={() => {
//           setDocListModalOpen(false);
//           setIsLoadingList(false);
//         }}
//         onSelect={(val) => {
//           setDocListModalOpen(false);
//           setIsLoadingList(false);
//           fetchDocument(val.toString());
//         }}
//         data={documentsList}
//         getSelectValue={(item) => item.DocNum || item.DocumentNumber}
//         columns={[
//           { key: "DocNum", label: "Doc Num" },
//           { key: "CardCode", label: customer?.CardCode ? "Customer Code" : "BP Code" },
//           { key: "CardName", label: customer?.CardName ? "Customer Name" : "BP Name" },
//           { key: "DocDate", label: "Date" },
//           { key: "DocumentStatus", label: "Status" },
//         ]}
//         isLoading={isLoadingList}
//         onLoadMore={() => fetchDocumentsList(true, listSearch)}
//         hasMore={listHasMore}
//         onSearch={(value) => {
//           setListSearch(value);
//           debouncedFetchDocumentsList(value);
//         }}
//         searchValue={listSearch}
//       />

//       <GenericModal
//         title="Select From Warehouse"
//         open={fromWhsModalOpen}
//         onClose={() => setFromWhsModalOpen(false)}
//         onSelect={(wh: Warehouse) => {
//           setFromWarehouse(wh.WhsCode);
//           setFromWhsModalOpen(false);
//           if (lines.length > 0) {
//             setTimeout(() => setSyncDialog({ open: true, type: "from", value: wh.WhsCode }), 200);
//           }
//         }}
//         data={warehouses}
//         columns={[
//           { key: "WhsCode", label: "Warehouse Code" },
//           { key: "WhsName", label: "Warehouse Name" },
//         ]}
//         getSelectValue={(item) => item}
//       />

//       <GenericModal
//         title="Select To Warehouse"
//         open={toWhsModalOpen}
//         onClose={() => setToWhsModalOpen(false)}
//         onSelect={(wh: Warehouse) => {
//           setToWarehouse(wh.WhsCode);
//           setToWhsModalOpen(false);
//           if (lines.length > 0) {
//             setTimeout(() => setSyncDialog({ open: true, type: "to", value: wh.WhsCode }), 200);
//           }
//         }}
//         data={warehouses}
//         columns={[
//           { key: "WhsCode", label: "Warehouse Code" },
//           { key: "WhsName", label: "Warehouse Name" },
//         ]}
//         getSelectValue={(item) => item}
//       />

//       <ConfirmationModal
//         open={syncDialog.open}
//         onOpenChange={(open) => !open && setSyncDialog((s) => ({ ...s, open: false }))}
//         title="Update Line Warehouses?"
//         description={
//           <>
//             Do you want to update the <strong>{syncDialog.type === "from" ? "From Warehouse" : "To Warehouse"}</strong> for all existing lines to <strong>{syncDialog.value}</strong>?
//           </>
//         }
//         cancelText="No, keep lines"
//         confirmText="Yes, update all"
//         onConfirm={() => {
//           if (syncDialog.type) {
//             updateAllLinesWarehouse(syncDialog.value, syncDialog.type === "from");
//           }
//           setSyncDialog({ open: false, type: null, value: "" });
//         }}
//       />

//       <ConfirmationModal
//         open={closeModalOpen}
//         onOpenChange={setCloseModalOpen}
//         title="Close Document"
//         description="Are you sure you want to close this document? Once closed, it cannot be edited."
//         cancelText="No"
//         confirmText="Yes"
//         onConfirm={() => {
//           if (DocEntry) {
//             handleCloseDocument(DocEntry);
//           }
//         }}
//         onCancel={() => setCloseModalOpen(false)}
//       />
//     </div >
//   );
// }

////// OLD CODE ABOVE AND NEW CODE DOWN//////////////


import { useState, useEffect, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { List } from "lucide-react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDocNavParams  } from "@/lib/docNavParams";
import { getDocumentsList } from "@/api+/sap/common/documentService";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { useInvDocConfig } from "./InvDocumentLayout";
import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
import { Warehouse } from "@/types/warehouse/warehouse";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { getGoodIssue, getGoodIssueList, getInventoryTransfer, getInventoryTransferRequest, closeInventoryTransferRequest } from "@/api+/sap/inventory/inventoryService";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { getDraftDocument } from "@/api+/sap/draft/draftService";
import { GenericModal } from "@/modals/GenericModal";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { DocumentType } from "@/types/master/DocumentType";
import { useUDFStore } from "@/stores/useUDFStore";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { useBranchStore } from "@/stores/useBranchStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { hydrateLineAllocations } from "@/lib/sap/helpers/hydrateLineAllocations";
import { resolveDocAuthStatus } from "@/lib/approval/approvalHeaderBadge";
import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";

const statusMap: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
};

export function InvDocumentHeader() {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [fromWhsModalOpen, setFromWhsModalOpen] = useState(false);
  const [toWhsModalOpen, setToWhsModalOpen] = useState(false);
  const [businessPartners, setBusinessPartners] = useState<BusinessPartner[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const {
    lines,
    customer,
    setCustomer,
    loadFromDocument,
    DocEntry,
    updateAllLinesWarehouse,
    fromWarehouse,
    toWarehouse,
    docDate,
    setFromWarehouse,
    setToWarehouse,
    setDocDate,
    comments,
    setComments,
    journalMemo,
    setJournalMemo,
    fieldAccess,
  } = useInventoryDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const loadWarehouses = useMasterDataStore((s) => s.loadWarehouses);
  const rawWarehouses = useMasterDataStore((s) => s.rawWarehouses);
  const [localWarehouses, setLocalWarehouses] = useState<Warehouse[]>([]);
  const warehouses: Warehouse[] = rawWarehouses.length > 0 ? rawWarehouses : localWarehouses;

  const docNum = watch("DocNum");
  const [docNumSearch, setDocNumSearch] = useState("");
  const [docListModalOpen, setDocListModalOpen] = useState(false);
  const [documentsList, setDocumentsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listSkip, setListSkip] = useState(0);
  const listSkipRef = useRef(0);
  const [listHasMore, setListHasMore] = useState(true);
  const listHasMoreRef = useRef(true);
  const [listSearch, setListSearch] = useState("");
  const LIST_PAGE_SIZE = 20;
  const abortControllerRef = useRef<AbortController | null>(null);
  const isFetchingRef = useRef(false);
  const watchedStatus = watch("DocStatus") || "bost_Open";
  const config = useInvDocConfig();
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);
  const [syncDialog, setSyncDialog] = useState<{
    open: boolean;
    type: "from" | "to" | null;
    value: string;
  }>({ open: false, type: null, value: "" });

  const { allowedActions } = useDocumentRights(config.type);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const isLoadedDocument = !!DocEntry && DocEntry > 0;
  const isHeaderDisabled = isLoadedDocument && watchedStatus === "bost_Close";
  const canChangeStatus = isLoadedDocument && !isClosing && watchedStatus === "bost_Open";
  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  useEffect(() => {
    const branchWhs = toWarehouse || fromWarehouse;
    const derivedBranch = warehouses.find(
      (w: any) => (w.WhsCode || w.WarehouseCode) === branchWhs
    )?.BPLid;
    const branchUnset = watchedBranch === undefined || watchedBranch === null;
    if (derivedBranch !== undefined && derivedBranch !== null) {
      if (derivedBranch !== watchedBranch) {
        setValue("BPL_IDAssignedToInvoice", derivedBranch);
      }
    } else if (!isLoadedDocument && branchUnset && sessionDefaultBranch !== null && sessionDefaultBranch !== undefined) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [toWarehouse, fromWarehouse, warehouses, watchedBranch, isLoadedDocument, sessionDefaultBranch, setValue]);

  const closeDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.InvTransferReq: return closeInventoryTransferRequest(entry);
      default: return Promise.reject(new Error("Close is not supported for this document type"));
    }
  };

  const handleCloseDocument = async (entry: number) => {
    if (isClosing) return;
    if (!allowedActions.includes("CloseDocument")) {
      toast.error("You don't have rights to close document. Contact Portal Administration.");
      setCloseModalOpen(false);
      return;
    }
    setIsClosing(true);
    setValue("DocStatus", "bost_Close");
    try {
      await closeDocumentByType(config.type, entry);
      toast.success("Document closed successfully");
    } catch (error: any) {
      setValue("DocStatus", "bost_Open");
      toast.error(error?.response?.data?.error || "Failed to close document");
    } finally {
      setIsClosing(false);
      setCloseModalOpen(false);
    }
  };

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const docNav = useDocNavParams();
  const autoCreatedRef = useRef(false);
  const lastAutoNavKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const fetchWarehouses = async () => {
      try {
        const res = await loadWarehouses();
        setLocalWarehouses(res);
      } catch (error) {
        console.error("Failed to fetch warehouses", error);
      }
    };
    fetchWarehouses();
  }, [loadWarehouses]);

  useEffect(() => {
    const currentState = useInventoryDocument.getState();
    if (currentState.isCopyingTo) return;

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
      setDocNumSearch(docEntryParam);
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
        fetchUdfDefinitions(config.type, true);
        applyDocumentData(resolvedDocument, config.type);

        useInventoryDocument.getState().setLoadedDraftData(resolvedDocument);
        if (redirectIfWpGeneratedDraft(router, pathname, config.type, resolvedDocument)) {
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

  const fromWhs = watch("FromWarehouse");
  const toWhs = watch("ToWarehouse");

  useEffect(() => {
    const currentState = useInventoryDocument.getState();
    if (currentState.isCopyingTo) return;
    const first = warehouses.length > 0
      ? (warehouses[0].WhsCode || (warehouses[0] as any).WarehouseCode)
      : "";
    if (!first) return;
    if (!fromWarehouse) {
      setFromWarehouse(first);
    }
    if (!toWarehouse) {
      setToWarehouse(first);
    }
  }, [warehouses, fromWarehouse, toWarehouse, setFromWarehouse, setToWarehouse]);

  useEffect(() => {
    if (docNum) {
      setDocNumSearch(docNum.toString());
    } else {
      // DocNum was reset (new blank document) — clear the search field
      setDocNumSearch("");
    }
  }, [docNum]);

  const getResourceName = (type: number) => {
    switch (type) {
      case DocumentType.InvTransfer: return "StockTransfers";
      case DocumentType.InvTransferReq: return "InventoryTransferRequests";
      case DocumentType.GoodIssue: return "GoodIssues";
      default: return "";
    }
  };

  const searchRequestIdRef = useRef(0);

  const fetchDocumentsList = async (isLoadMore = false, searchText?: string) => {
    const resourceName = getResourceName(config.type);
    if (!resourceName) return;

    setIsLoadingList(true);
    try {
      const currentSkip = isLoadMore ? listSkipRef.current + LIST_PAGE_SIZE : 0;
      let rawList: any[] = [];
      let hasMore = false;

      if (config.type === DocumentType.GoodIssue) {
        const page = await getGoodIssueList(currentSkip, LIST_PAGE_SIZE, searchText);
        rawList = page.value;
        hasMore = page.hasMore;
      } else {
        rawList = await getDocumentsList(resourceName, currentSkip, LIST_PAGE_SIZE, searchText);
        hasMore = rawList.length === LIST_PAGE_SIZE;
      }

      if (isLoadMore) {
        setListSkip(currentSkip);
        listSkipRef.current = currentSkip;
      } else {
        setListSkip(0);
        listSkipRef.current = 0;
      }

      const newDocs = (rawList || []).map((d: any) => ({
        ...d,
        DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
      }));

      if (isLoadMore) {
        setDocumentsList(prev => [...prev, ...newDocs]);
      } else {
        setDocumentsList(newDocs);
      }

      setListHasMore(hasMore);
      listHasMoreRef.current = hasMore;
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to fetch documents list.");
    } finally {
      setIsLoadingList(false);
    }
  };

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

  useEffect(() => {
    if (!docListModalOpen) {
      setDocumentsList([]);
      setIsLoadingList(false);
      setListSearch("");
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
  }, [config.type]);

  const handleSelectBP = (bp: BusinessPartner) => {
    setCustomer(bp);
    setValue("CardCode", bp.CardCode, { shouldDirty: true });
    setValue("CardName", bp.CardName, { shouldDirty: true });
    setModalOpen(false);
  };

  const fetchDocument = async (overrideNum?: string) => {
    const rawNum = overrideNum || docNumSearch;
    const docNumInt = parseInt(rawNum);
    if (isNaN(docNumInt) || docNumInt <= 0) {
      toast.error("Please enter a valid document number to load.");
      return;
    }

    setDocNumSearch(docNumInt.toString());
    useInventoryDocument.getState().setLoadedDraftData(null);
    setIsLoading(true);

    try {
      let documentData;
      if (config.type === DocumentType.InvTransferReq) {
        documentData = await getInventoryTransferRequest(docNumInt);
      } else if (config.type === DocumentType.InvTransfer) {
        documentData = await getInventoryTransfer(docNumInt);
      } else if (config.type === DocumentType.GoodIssue) {
        documentData = await getGoodIssue(docNumInt);
      } 

      if (documentData) {
        fetchUdfDefinitions(config.type, true);
        applyDocumentData(documentData, config.type);
      } else {
        toast.error("Document not found.");
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        toast.info("Document not found.");
      } else {
        const message = getSapErrorMessage(error);
        toast.error(message || "An error occurred while fetching the document.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const applyDocumentData = (documentData: any, type: number) => {
    setValue("DocEntry", documentData.DocEntry || 0);
    setValue("DocNum", documentData.DocNum || 0);
    const dateStr = documentData.TaxDate ? documentData.TaxDate.split("T")[0] : "";
    setValue("DocDate", dateStr);
    setValue("TaxDate", dateStr);
    setValue("DocDueDate", dateStr);
    setValue("CardCode", documentData.CardCode || "");
    setValue("CardName", documentData.CardName || "");
    setValue("FromWarehouse", documentData.FromWarehouse || "");
    setValue("ToWarehouse", documentData.ToWarehouse || "");
    setValue("Comments", documentData.Comments || "");
    setValue("JournalMemo", documentData.JournalMemo || "");
    setDocDate(dateStr);
    setCustomer(documentData.CardCode ? { CardCode: documentData.CardCode, CardName: documentData.CardName || "" } : null);
    setComments(documentData.Comments || "");
    setFromWarehouse(documentData.FromWarehouse || "");
    setToWarehouse(documentData.ToWarehouse || "");
    setJournalMemo(documentData.JournalMemo || "");
    setValue("DocStatus", documentData.DocumentStatus);
    setValue("BPL_IDAssignedToInvoice", documentData.BPL_IDAssignedToInvoice ?? documentData.BPLId);
    setValue("AuthorizationStatus", resolveDocAuthStatus(documentData));
    setValue("U_WP_ApprEngine", (documentData as any).U_WP_ApprEngine || "");
    setValue("U_WP_ApprStatus", (documentData as any).U_WP_ApprStatus || "");

    const isCopy = type !== config.type;
    loadFromDocument(documentData, type, isCopy);
    if (isCopy) {
      setValue("DocEntry", 0);
      setValue("DocNum", 0);
      setValue("AuthorizationStatus", "");
    } else if (Number(documentData.DocEntry) > 0) {
      // SL GET omits line SerialNumbers/BatchNumbers — pull allocations from SAP.
      void hydrateLineAllocations(
        config.type,
        Number(documentData.DocEntry),
        useInventoryDocument.getState().lines,
        (patch) => {
          useInventoryDocument.setState((s) => ({
            lines: s.lines.map((line, idx) => {
              const key = (line as any).LineNum ?? idx;
              return patch.has(key) ? { ...line, ...patch.get(key) } : line;
            }),
          }));
        }
      );
    }
    toast.success(`Document loaded successfully.`);
  }

  return (
    // <div className="flex flex-col lg:flex-row gap-4">
    //   <div className="flex flex-col gap-2 w-full lg:w-1/2">
    //     {config.type !== DocumentType.GoodIssue && hasFieldAccess("CardCode") && (
    //       <div className="flex items-center gap-3">
    //         <AppLabel className="w-28 shrink-0">Customer</AppLabel>
    //         <div className="flex items-center gap-2">
    //           <Input
    //             type="text"
    //             value={customer?.CardCode || ""}
    //             className="h-8 w-56 pr-10"
    //             placeholder="Card Code"
    //             readOnly
    //           />
    //           <Button
    //             type="button"
    //             variant="outline"
    //             size="icon"
    //             className="h-8 w-8 cursor-pointer"
    //             disabled={DocEntry > 0}
    //             onClick={() => {
    //               setModalOpen(true);
    //             }}
    //           >
    //             <Search className="h-5 w-5" />
    //           </Button>
    //         </div>
    //       </div>
    //     )}

    //     {config.type !== DocumentType.GoodIssue && hasFieldAccess("CardName") && (
    //       <div className="flex items-center gap-3 w-full">
    //         <AppLabel className="w-28 shrink-0">Name</AppLabel>
    //         <Input
    //           type="text"
    //           value={customer?.CardName || ""}
    //           className="h-8 w-56"
    //           placeholder="Card Name"
    //           readOnly
    //         />
    //       </div>
    //     )}

    //     {multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && (
    //     <div className="flex items-center gap-3 w-full">
    //       <AppLabel className="w-28 shrink-0">Branch</AppLabel>
    //       <Select
    //         value={watchedBranch ? String(watchedBranch) : ""}
    //         onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
    //         disabled={isHeaderDisabled}
    //       >
    //         <SelectTrigger className="w-56">
    //           <SelectValue placeholder="Select branch" />
    //         </SelectTrigger>

    //         <SelectContent>
    //           <SelectGroup>
    //             <SelectLabel>Select Branch</SelectLabel>
    //             {assignedBranches.map((b) => (
    //               <SelectItem key={b.BPLID} value={String(b.BPLID)}>
    //                 {b.BPLName}
    //                 {b.Disabled === "tYES" ? " (Inactive)" : ""}
    //               </SelectItem>
    //             ))}
    //           </SelectGroup>
    //         </SelectContent>
    //       </Select>
    //     </div>
    //     )}

    //     {config.type !== DocumentType.GoodIssue && hasFieldAccess("FromWarehouse") && (
    //       <div className="flex items-center gap-3 w-full">
    //         <AppLabel className="w-28 shrink-0">From Warehouse</AppLabel>
    //         <div className="flex items-center gap-2">
    //           <Input
    //             type="text"
    //             value={fromWarehouse}
    //             className="h-8 w-56 bg-gray-100 text-gray-500 cursor-not-allowed"
    //             readOnly
    //           />
    //           <Button
    //             type="button"
    //             variant="outline"
    //             size="icon"
    //             className="h-8 w-8 cursor-pointer"
    //             disabled={DocEntry > 0}
    //             onClick={() => setFromWhsModalOpen(true)}
    //           >
    //             <Search className="h-5 w-5" />
    //           </Button>
    //         </div>
    //       </div>
    //     )}

    //     {config.type !== DocumentType.GoodIssue && hasFieldAccess("ToWarehouse") && (
    //       <div className="flex items-center gap-3 w-full">
    //         <AppLabel className="w-28 shrink-0">To Warehouse</AppLabel>
    //         <div className="flex items-center gap-2">
    //           <Input
    //             type="text"
    //             value={toWarehouse}
    //             className="h-8 w-56 bg-gray-100 text-gray-500 cursor-not-allowed"
    //             readOnly
    //           />
    //           <Button
    //             type="button"
    //             variant="outline"
    //             size="icon"
    //             className="h-8 w-8 cursor-pointer"
    //             disabled={DocEntry > 0}
    //             onClick={() => setToWhsModalOpen(true)}
    //           >
    //             <Search className="h-5 w-5" />
    //           </Button>
    //         </div>
    //       </div>
    //     )}

    //   </div>

    //   <div className="flex flex-col gap-2 w-full lg:w-1/2">
    //     <div className="flex flex-col gap-2 items-end">
    //       <div className="flex items-center gap-1">
    //         <Input
    //           type="text"
    //           placeholder="Search document..."
    //           className="h-8 w-47"
    //           value={docNumSearch}
    //           onChange={(e) => setDocNumSearch(e.target.value)}
    //           onKeyDown={(e) => {
    //             if (e.key === "Enter") {
    //               e.preventDefault();
    //               fetchDocument(docNumSearch);
    //             }
    //           }}
    //         />
    //         <Button
    //           type="button"
    //           variant="outline"
    //           size="icon"
    //           className="h-8 w-8 cursor-pointer"
    //           onClick={() => fetchDocument(docNumSearch)}
    //         >
    //           {isLoading ? (
    //             <Loader2 className="h-5 w-5 animate-spin" />
    //           ) : (
    //             <Search className="h-5 w-5" />
    //           )}
    //         </Button>
    //         <Button
    //           type="button"
    //           variant="outline"
    //           size="icon"
    //           className="h-8 w-8 cursor-pointer"
    //           onClick={() => {
    //             setDocListModalOpen(true);
    //             fetchDocumentsList(false);
    //           }}
    //           title="List documents (Ctrl+F)"
    //         >
    //           {isLoadingList ? (
    //             <Loader2 className="h-5 w-5 animate-spin" />
    //           ) : (
    //             <List className="h-5 w-5" />
    //           )}
    //         </Button>
    //       </div>
    //     </div>

    //     {config.type === DocumentType.InvTransferReq && (
    //       <div className="flex justify-end items-center gap-3 w-full">
    //         <AppLabel className="w-28 shrink-0 text-right">Status</AppLabel>
    //         <Select
    //           value={watchedStatus}
    //           onValueChange={(val) => {
    //             if (val === "bost_Close") {
    //               setCloseModalOpen(true);
    //             } else {
    //               setValue("DocStatus", val);
    //             }
    //           }}
    //           disabled={!canChangeStatus}
    //         >
    //           <SelectTrigger className="h-8 w-56">
    //             <SelectValue placeholder="Select status" />
    //           </SelectTrigger>
    //           <SelectContent>
    //             <SelectGroup>
    //               <SelectLabel>Select Status</SelectLabel>
    //               {Object.entries(statusMap).map(([key, label]) => (
    //                 <SelectItem key={key} value={key}>
    //                   {label}
    //                 </SelectItem>
    //               ))}
    //             </SelectGroup>
    //           </SelectContent>
    //         </Select>
    //       </div>
    //     )}

    //     {hasFieldAccess("DocDate") && (
    //     <div className="flex justify-end items-center gap-3 w-full">
    //       <AppLabel className="w-28 shrink-0 text-right">Document Date</AppLabel>
    //       <Input
    //         type="date"
    //         value={docDate}
    //         onChange={(e) => {
    //           setDocDate(e.target.value);
    //           setValue("DocDate", e.target.value);
    //           setValue("TaxDate", e.target.value);
    //         }}
    //         className="h-8 w-56"
    //         disabled={DocEntry > 0}
    //       />
    //     </div>
    //     )}
    //   </div>

    //   <BusinessPartnerSelectorDialog
    //     open={modalOpen}
    //     onClose={() => setModalOpen(false)}
    //     onSelect={(bp) => {
    //       handleSelectBP(bp);
    //       setModalOpen(false);
    //     }}
    //   />

    //   <GenericModal
    //     title={`Select ${getResourceName(config.type).replace(/([A-Z])/g, ' $1').trim()}`}
    //     open={docListModalOpen}
    //     onClose={() => {
    //       setDocListModalOpen(false);
    //       setIsLoadingList(false);
    //     }}
    //     onSelect={(val) => {
    //       setDocListModalOpen(false);
    //       setIsLoadingList(false);
    //       fetchDocument(val.toString());
    //     }}
    //     data={documentsList}
    //     getSelectValue={(item) => item.DocNum || item.DocumentNumber}
    //     columns={[
    //       { key: "DocNum", label: "Doc Num" },
    //       { key: "CardCode", label: customer?.CardCode ? "Customer Code" : "BP Code" },
    //       { key: "CardName", label: customer?.CardName ? "Customer Name" : "BP Name" },
    //       { key: "DocDate", label: "Date" },
    //       { key: "DocumentStatus", label: "Status" },
    //     ]}
    //     isLoading={isLoadingList}
    //     onLoadMore={() => fetchDocumentsList(true, listSearch)}
    //     hasMore={listHasMore}
    //     onSearch={(value) => {
    //       setListSearch(value);
    //       debouncedFetchDocumentsList(value);
    //     }}
    //     searchValue={listSearch}
    //   />

    //   <GenericModal
    //     title="Select From Warehouse"
    //     open={fromWhsModalOpen}
    //     onClose={() => setFromWhsModalOpen(false)}
    //     onSelect={(wh: Warehouse) => {
    //       setFromWarehouse(wh.WhsCode);
    //       setFromWhsModalOpen(false);
    //       if (lines.length > 0) {
    //         setTimeout(() => setSyncDialog({ open: true, type: "from", value: wh.WhsCode }), 200);
    //       }
    //     }}
    //     data={warehouses}
    //     columns={[
    //       { key: "WhsCode", label: "Warehouse Code" },
    //       { key: "WhsName", label: "Warehouse Name" },
    //     ]}
    //     getSelectValue={(item) => item}
    //   />

    //   <GenericModal
    //     title="Select To Warehouse"
    //     open={toWhsModalOpen}
    //     onClose={() => setToWhsModalOpen(false)}
    //     onSelect={(wh: Warehouse) => {
    //       setToWarehouse(wh.WhsCode);
    //       setToWhsModalOpen(false);
    //       if (lines.length > 0) {
    //         setTimeout(() => setSyncDialog({ open: true, type: "to", value: wh.WhsCode }), 200);
    //       }
    //     }}
    //     data={warehouses}
    //     columns={[
    //       { key: "WhsCode", label: "Warehouse Code" },
    //       { key: "WhsName", label: "Warehouse Name" },
    //     ]}
    //     getSelectValue={(item) => item}
    //   />

    //   <ConfirmationModal
    //     open={syncDialog.open}
    //     onOpenChange={(open) => !open && setSyncDialog((s) => ({ ...s, open: false }))}
    //     title="Update Line Warehouses?"
    //     description={
    //       <>
    //         Do you want to update the <strong>{syncDialog.type === "from" ? "From Warehouse" : "To Warehouse"}</strong> for all existing lines to <strong>{syncDialog.value}</strong>?
    //       </>
    //     }
    //     cancelText="No, keep lines"
    //     confirmText="Yes, update all"
    //     onConfirm={() => {
    //       if (syncDialog.type) {
    //         updateAllLinesWarehouse(syncDialog.value, syncDialog.type === "from");
    //       }
    //       setSyncDialog({ open: false, type: null, value: "" });
    //     }}
    //   />

    //   <ConfirmationModal
    //     open={closeModalOpen}
    //     onOpenChange={setCloseModalOpen}
    //     title="Close Document"
    //     description="Are you sure you want to close this document? Once closed, it cannot be edited."
    //     cancelText="No"
    //     confirmText="Yes"
    //     onConfirm={() => {
    //       if (DocEntry) {
    //         handleCloseDocument(DocEntry);
    //       }
    //     }}
    //     onCancel={() => setCloseModalOpen(false)}
    //   />
    // </div >



<>
  <div className="grid w-full grid-cols-1 items-start gap-x-8 gap-y-4 lg:grid-cols-2">

    {/* ==================== LEFT COLUMN ==================== */}
    <div className="flex min-w-0 w-full flex-col gap-1">

      {/* Customer */}
      {config.type !== DocumentType.GoodIssue &&
        hasFieldAccess("CardCode") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
              Customer
            </AppLabel>

            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Input
                type="text"
                value={customer?.CardCode || ""}
                className="h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
                placeholder="Customer code"
                readOnly
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer"
                disabled={DocEntry > 0}
                onClick={() => setModalOpen(true)}
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

      {/* Customer Name */}
      {config.type !== DocumentType.GoodIssue &&
        hasFieldAccess("CardName") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
              Name
            </AppLabel>

            <Input
              type="text"
              value={customer?.CardName || ""}
              className="h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
              placeholder="Customer name"
              readOnly
            />
          </div>
        )}

      {/* Branch */}
      {multiBranchEnabled &&
        hasFieldAccess("BPL_IDAssignedToInvoice") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
              Branch
            </AppLabel>

            <Select
              value={watchedBranch ? String(watchedBranch) : ""}
              onValueChange={(val) =>
                setValue("BPL_IDAssignedToInvoice", Number(val))
              }
              disabled={isHeaderDisabled}
            >
              <SelectTrigger className="!h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100">
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>

              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Select Branch</SelectLabel>

                  {assignedBranches.map((b) => (
                    <SelectItem
                      key={b.BPLID}
                      value={String(b.BPLID)}
                    >
                      {b.BPLName}
                      {b.Disabled === "tYES" ? " (Inactive)" : ""}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}

      {/* From Warehouse */}
      {config.type !== DocumentType.GoodIssue &&
        hasFieldAccess("FromWarehouse") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
              From Warehouse
            </AppLabel>

            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Input
                type="text"
                value={fromWarehouse}
                className="h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
                placeholder="From warehouse"
                readOnly
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer"
                disabled={DocEntry > 0}
                onClick={() => setFromWhsModalOpen(true)}
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

      {/* To Warehouse */}
      {config.type !== DocumentType.GoodIssue &&
        hasFieldAccess("ToWarehouse") && (
          <div className="flex w-full min-w-0 items-center gap-0">
            <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
              To Warehouse
            </AppLabel>

            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Input
                type="text"
                value={toWarehouse}
                className="h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
                placeholder="To warehouse"
                readOnly
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0 cursor-pointer"
                disabled={DocEntry > 0}
                onClick={() => setToWhsModalOpen(true)}
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

    </div>

    {/* ==================== RIGHT COLUMN ==================== */}
    <div className="flex min-w-0 w-full flex-col gap-1 lg:items-end">

      {/* Document Search */}
      <div className="flex w-full min-w-0 items-center gap-0 lg:justify-end">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:w-48 lg:flex-none">
          <Input
            type="text"
            placeholder="Search by document number..."
            className="h-7 flex-1 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none placeholder:font-normal placeholder:text-slate-400 lg:w-auto"
            value={docNumSearch}
            onChange={(e) => setDocNumSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                fetchDocument(docNumSearch);
              }
            }}
          />

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 shrink-0 cursor-pointer"
            onClick={() => fetchDocument(docNumSearch)}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 shrink-0 cursor-pointer"
            onClick={() => {
              setDocListModalOpen(true);
              fetchDocumentsList(false);
            }}
            title="List documents (Ctrl+F)"
          >
            {isLoadingList ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <List className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Status - Inventory Transfer Request */}
      {config.type === DocumentType.InvTransferReq && (
        <div className="flex w-full min-w-0 items-center gap-0 lg:justify-end">
          <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
            Status
          </AppLabel>

          <Select
            value={watchedStatus}
            onValueChange={(val) => {
              if (val === "bost_Close") {
                setCloseModalOpen(true);
              } else {
                setValue("DocStatus", val);
              }
            }}
            disabled={!canChangeStatus}
          >
            <SelectTrigger className="!h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100">
              <SelectValue placeholder="Select status" />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select Status</SelectLabel>

                {Object.entries(statusMap).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Document Date */}
      {hasFieldAccess("DocDate") && (
        <div className="flex w-full min-w-0 items-center gap-0 lg:justify-end">
          <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
            Document Date
          </AppLabel>

          <Input
            type="date"
            value={docDate}
            onChange={(e) => {
              setDocDate(e.target.value);
              setValue("DocDate", e.target.value);
              setValue("TaxDate", e.target.value);
            }}
            className="h-7 w-48 min-w-0 rounded-sm border bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
            disabled={DocEntry > 0}
          />
        </div>
      )}

    </div>
  </div>

  {/* ==================== MODALS ==================== */}

  {/* Customer Selector */}
  <BusinessPartnerSelectorDialog
    open={modalOpen}
    onClose={() => setModalOpen(false)}
    onSelect={(bp) => {
      handleSelectBP(bp);
      setModalOpen(false);
    }}
  />

  {/* Document List */}
  <GenericModal
    title={`Select ${getResourceName(config.type)
      .replace(/([A-Z])/g, " $1")
      .trim()}`}
    open={docListModalOpen}
    onClose={() => {
      setDocListModalOpen(false);
      setIsLoadingList(false);
    }}
    onSelect={(val) => {
      setDocListModalOpen(false);
      setIsLoadingList(false);
      fetchDocument(val.toString());
    }}
    data={documentsList}
    getSelectValue={(item) => item.DocNum || item.DocumentNumber}
    columns={[
      { key: "DocNum", label: "Doc Num" },
      {
        key: "CardCode",
        label: customer?.CardCode ? "Customer Code" : "BP Code",
      },
      {
        key: "CardName",
        label: customer?.CardName ? "Customer Name" : "BP Name",
      },
      { key: "DocDate", label: "Date" },
      { key: "DocumentStatus", label: "Status" },
    ]}
    isLoading={isLoadingList}
    onLoadMore={() => fetchDocumentsList(true, listSearch)}
    hasMore={listHasMore}
    onSearch={(value) => {
      setListSearch(value);
      debouncedFetchDocumentsList(value);
    }}
    searchValue={listSearch}
  />

  {/* From Warehouse Selector */}
  <GenericModal
    title="Select From Warehouse"
    open={fromWhsModalOpen}
    onClose={() => setFromWhsModalOpen(false)}
    onSelect={(wh: Warehouse) => {
      setFromWarehouse(wh.WhsCode);
      setFromWhsModalOpen(false);

      if (lines.length > 0) {
        setTimeout(
          () =>
            setSyncDialog({
              open: true,
              type: "from",
              value: wh.WhsCode,
            }),
          200
        );
      }
    }}
    data={warehouses}
    columns={[
      { key: "WhsCode", label: "Warehouse Code" },
      { key: "WhsName", label: "Warehouse Name" },
    ]}
    getSelectValue={(item) => item}
  />

  {/* To Warehouse Selector */}
  <GenericModal
    title="Select To Warehouse"
    open={toWhsModalOpen}
    onClose={() => setToWhsModalOpen(false)}
    onSelect={(wh: Warehouse) => {
      setToWarehouse(wh.WhsCode);
      setToWhsModalOpen(false);

      if (lines.length > 0) {
        setTimeout(
          () =>
            setSyncDialog({
              open: true,
              type: "to",
              value: wh.WhsCode,
            }),
          200
        );
      }
    }}
    data={warehouses}
    columns={[
      { key: "WhsCode", label: "Warehouse Code" },
      { key: "WhsName", label: "Warehouse Name" },
    ]}
    getSelectValue={(item) => item}
  />

  {/* Warehouse Synchronization Confirmation */}
  <ConfirmationModal
    open={syncDialog.open}
    onOpenChange={(open) =>
      !open &&
      setSyncDialog((s) => ({
        ...s,
        open: false,
      }))
    }
    title="Update Line Warehouses?"
    description={
      <>
        Do you want to update the{" "}
        <strong>
          {syncDialog.type === "from"
            ? "From Warehouse"
            : "To Warehouse"}
        </strong>{" "}
        for all existing lines to{" "}
        <strong>{syncDialog.value}</strong>?
      </>
    }
    cancelText="No, keep lines"
    confirmText="Yes, update all"
    onConfirm={() => {
      if (syncDialog.type) {
        updateAllLinesWarehouse(
          syncDialog.value,
          syncDialog.type === "from"
        );
      }

      setSyncDialog({
        open: false,
        type: null,
        value: "",
      });
    }}
  />

  {/* Close Document Confirmation */}
  <ConfirmationModal
    open={closeModalOpen}
    onOpenChange={setCloseModalOpen}
    title="Close Document"
    description="Are you sure you want to close this document? Once closed, it cannot be edited."
    cancelText="No"
    confirmText="Yes"
    onConfirm={() => {
      if (DocEntry) {
        handleCloseDocument(DocEntry);
      }
    }}
    onCancel={() => setCloseModalOpen(false)}
  />
</>






  );
}