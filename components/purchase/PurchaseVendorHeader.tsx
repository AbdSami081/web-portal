import React, { useState, useEffect, useCallback, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppLabel } from "@/components/Custom/AppLabel";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { FileText, Loader2, Plus, Search, List, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PurchaseDocumentType } from "@/types/purchase/purchaseDocuments.type";
import {
  getPurchaseOrderDocument,
  getPurchaseDeliveryDocument,
  getPurchaseQuotationDocument,
  getAPInvoiceDocument,
  getPurchaseRequestDocument,
  getAPCreditMemoDocument,
  getGoodsReturnDocument,
  getGoodsReturnRequestDocument,
  getAPDownPaymentRequestDocument,
  getAPDownPaymentInvoiceDocument,
  closePurchaseOrder,
  closePurchaseQuotation,
  closePurchaseRequest,
  closePurchaseDeliveryNote,
  closePurchaseInvoice,
  closePurchaseReturn,
  closePurchaseCreditNote,
  closePurchaseDownPayment,
  closeGoodsReturnRequest,
  closeReservePurchaseInvoice,
} from "@/api+/sap/purchase/purchaseService";
import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
import { GenericModal } from "@/modals/GenericModal";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BusinessPartner } from "@/types/purchase/businessPartner.type";
import { usePurchaseDocConfig, useHeaderFetchRef } from "../purchase/PurchaseDocumentLayout";
import { toast } from "sonner";
import { getDocumentsList } from "@/api+/sap/common/documentService";
import { DocumentType } from "@/types/master/DocumentType";
import { getDraftDocument, findDraftByNumber } from "@/api+/sap/draft/draftService";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { usePathname, useRouter } from "next/navigation";
import { useDocNavParams } from "@/lib/docNavParams";
import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";
import { useAuth } from "@/context/authContext";
import { getAdminSettings } from "@/api+/sap/administration/administrationService";
import { useBranchStore } from "@/stores/useBranchStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { hydrateLineAllocations } from "@/lib/sap/helpers/hydrateLineAllocations";
import { resolveDocAuthStatus, resolveDocWpApprStatus } from "@/lib/approval/approvalHeaderBadge";

const statusMap: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
};

// PurchaseRequests and APDownPaymentRequest share the same SAP object code
// (1470000113), so this can't disambiguate them by number alone — the "Valid Until"
// label for Purchase Request is applied separately below via isPurchaseRequest,
// which already disambiguates by route path.
const dateLabel2: Record<number, string> = {
  [PurchaseDocumentType.PurchaseQuotation]: "Valid Until",
  [PurchaseDocumentType.PurchaseOrder]: "Delivery Date",
  [PurchaseDocumentType.GoodsReceiptPO]: "Due Date",
  [PurchaseDocumentType.APInvoice]: "Due Date",
};

interface PurchaseVendorHeaderProps {
  docType: PurchaseDocumentType | DocumentType;
}

const getResourceName = (type: number, pathname = "") => {
  const currentPath = pathname.toLowerCase();

  // APDownPaymentRequest and PurchaseRequests share the same SAP object code
  // (1470000113), so disambiguate by route path instead of by object code.
  if (currentPath.includes("apdownpaymentrequest")) return "PurchaseDownPayments";
  if (currentPath.includes("apdownpaymentinvoice")) return "PurchaseDownPayments";
  if (currentPath.includes("purchase/request")) return "PurchaseRequests";

  switch (type) {
    case PurchaseDocumentType.PurchaseRequests:
      return "PurchaseRequests";
    case PurchaseDocumentType.PurchaseQuotation:
      return "PurchaseQuotations";
    case PurchaseDocumentType.PurchaseOrder:
      return "PurchaseOrders";
    case PurchaseDocumentType.GoodsReceiptPO:
      return "PurchaseDeliveryNotes";
    case PurchaseDocumentType.APInvoice:
      return "PurchaseInvoices";
    case DocumentType.APCreditMemo:
      return "PurchaseCreditNotes";
    case DocumentType.GoodsReturn:
      return "PurchaseReturns";
    case DocumentType.GoodsReturnRequest:
      return "GoodsReturnRequest";
    case DocumentType.APDownPaymentInvoice:
      return "PurchaseDownPayments";
    default:
      return "";
  }
};

export function PurchaseVendorHeader({ docType }: PurchaseVendorHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const docNav = useDocNavParams();
  const {
    register,
    watch,
    setValue,
  } = useFormContext();
  const { requester, setRequester, loadFromDocument, setDocDate, setDocDueDate, setTaxDate, setRequiredDate, setComments, fieldAccess } = usePurchaseDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const { user } = useAuth();

  const config = usePurchaseDocConfig();
  const isPurchaseRequest =
    (config.type as number) === DocumentType.PurchaseRequests &&
    !pathname.toLowerCase().includes("apdownpaymentrequest");
  const [notifyRqr, setNotifyRqr] = useState<string>("N");

  const docEntry = watch("DocEntry");
  const watchedStatus = watch("DocStatus") || "bost_Open";
  const docNum = watch("DocNum");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isHeaderDisabled = isLoadedDocument && watchedStatus === "bost_Close";

  const { allowedActions } = useDocumentRights(config.type);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const closeDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.PurchaseOrder: return closePurchaseOrder(entry);
      case DocumentType.PurchaseQuotation: return closePurchaseQuotation(entry);
      case DocumentType.PurchaseRequests: return closePurchaseRequest(entry);
      case DocumentType.GoodsReceiptPO: return closePurchaseDeliveryNote(entry);
      case DocumentType.APInvoice: return closePurchaseInvoice(entry);
      case DocumentType.GoodsReturn: return closePurchaseReturn(entry);
      case DocumentType.APCreditMemo: return closePurchaseCreditNote(entry);
      case DocumentType.APDownPaymentInvoice: return closePurchaseDownPayment(entry);
      case DocumentType.GoodsReturnRequest: return closeGoodsReturnRequest(entry);
      case DocumentType.APReserveInvoice: return closeReservePurchaseInvoice(entry);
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
      await closeDocumentByType(config.type as number, entry);
      toast.success("Document closed successfully");
    } catch (error: any) {
      setValue("DocStatus", "bost_Open");
      toast.error(error?.response?.data?.error || error?.response?.data?.message || "Failed to close document");
    } finally {
      setIsClosing(false);
      setCloseModalOpen(false);
    }
  };

  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  useEffect(() => {
    if (!isLoadedDocument && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [isLoadedDocument, watchedBranch, sessionDefaultBranch, setValue]);

  const needsRequiredDate = isPurchaseRequest || config.type === DocumentType.PurchaseQuotation;
  const [searchValue, setSearchValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);

  const [hasMore, setHasMore] = useState(true);
  const [docListModalOpen, setDocListModalOpen] = useState(false);
  const [documentsList, setDocumentsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [skip, setSkip] = useState(0);
  const [listSearch, setListSearch] = useState("");
  const PAGE_SIZE = 20;
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const [withholdingModalOpen, setWithholdingModalOpen] = useState(false);
  const [withholdingListModalOpen, setWithholdingListModalOpen] = useState(false);
  const [withholdingList, setWithholdingList] = useState<any[]>([]);
  const [withholdingSearch, setWithholdingSearch] = useState("");
  const [activeWithholdingRowId, setActiveWithholdingRowId] = useState(1);
  const [withholdingRows, setWithholdingRows] = useState<any[]>([
    {
      id: 1,
      code: "",
      name: "",
      rate: "",
      baseAmount: "",
      taxableAmount: "",
      wtaxAmount: "",
      category: "",
      baseType: "",
      criteria: "",
      roundingType: "",
      account: "",
    },
  ]);

  const updateWithholdingRow = (id: number, field: string, value: string) => {
    setWithholdingRows((rows) =>
      rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const addWithholdingRow = () => {
    const nextId = Math.max(0, ...withholdingRows.map((row) => row.id)) + 1;
    setWithholdingRows((rows) => [
      ...rows,
      {
        id: nextId,
        code: "",
        name: "",
        rate: "",
        baseAmount: "",
        taxableAmount: "",
        wtaxAmount: "",
        category: "",
        baseType: "",
        criteria: "",
        roundingType: "",
        account: "",
      },
    ]);
    setActiveWithholdingRowId(nextId);
  };

  const removeWithholdingRow = (id: number) => {
    setWithholdingRows((rows) => {
      if (rows.length === 1) {
        return [{ ...rows[0], code: "", name: "", rate: "", baseAmount: "", taxableAmount: "", wtaxAmount: "", category: "", baseType: "", criteria: "", roundingType: "", account: "" }];
      }
      return rows.filter((row) => row.id !== id);
    });
  };

  const searchRequestIdRef = useRef(0);

  useEffect(() => {
    if (isPurchaseRequest) {
      getAdminSettings().then((settings) => {
        if (settings?.notifyRqr || settings?.NotifyRequester) {
          setNotifyRqr(settings.notifyRqr || settings.NotifyRequester);
        }
      });
    }
  }, [isPurchaseRequest]);

  useEffect(() => {
    if (isPurchaseRequest && user) {
      if (!watch("Requester")) {
        setValue("Requester", user.userName || user.empId || "");
      }
      if (!watch("RequesterName")) {
        setValue("RequesterName", user.fullName || user.userName || "");
      }
    }
  }, [isPurchaseRequest, user, setValue, watch]);

  const fetchDocumentsList = useCallback(
    async (isLoadMore = false, searchText?: string) => {
      const resourceName = getResourceName(config.type, pathname);
      if (!resourceName) {
        console.error("Resource name not found for docType:", config.type);
        return;
      }

      const requestId = ++searchRequestIdRef.current;
      const currentSkip = isLoadMore ? skip + PAGE_SIZE : 0;

      setIsLoadingList(true);
      try {
        const data = await getDocumentsList(
          resourceName,
          currentSkip,
          PAGE_SIZE,
          searchText,
        );

        if (requestId !== searchRequestIdRef.current) return;

        const newDocs = (data || []).map((d: any) => ({
          ...d,
          DocumentStatus:
            d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
        }));
        newDocs.sort((a: { DocNum?: number }, b: { DocNum?: number }) => Number(b.DocNum ?? 0) - Number(a.DocNum ?? 0));

        if (isLoadMore) {
          setDocumentsList((prev) => [...prev, ...newDocs]);
          setSkip(currentSkip);
        } else {
          setDocumentsList(newDocs);
          setSkip(0);
        }
        setHasMore(newDocs.length === PAGE_SIZE);
      } catch (error) {
        if (requestId === searchRequestIdRef.current) {
          toast.error("Failed to fetch documents list.");
        }
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setIsLoadingList(false);
        }
      }
    },
    [config.type, skip, PAGE_SIZE, pathname],
  );

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

  const searchInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (docNum && Number(docNum) > 0) setSearchValue(docNum.toString());
    else setSearchValue("");
  }, [docNum]);

  useEffect(() => {
    if (requester && !isPurchaseRequest) {
      setValue("CardCode", requester.CardCode);
      setValue("CardName", requester.CardName);
    }
  }, [requester, setValue, isPurchaseRequest]);

  const lastAutoNavKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const draftEntryParam = (docNav.draftEntry ?? "").toString().trim();
    const docEntryParam = (docNav.docEntry ?? "").toString().trim();
    const isDraftNav = (docNav.draft ?? "") === "1" || pathname.toLowerCase().includes("/purchase/draft");

    if (isDraftNav && draftEntryParam && draftEntryParam !== "0") {
      const navKey = `draft:${draftEntryParam}`;
      if (lastAutoNavKeyRef.current === navKey) return;
      lastAutoNavKeyRef.current = navKey;

      setSearchValue(draftEntryParam);
      fetchDocument(draftEntryParam, { isDraft: true });
      return;
    }

    if (!docEntryParam || docEntryParam === "0") return;

    const navKey = `doc:${docEntryParam}`;
    if (lastAutoNavKeyRef.current === navKey) return;
    lastAutoNavKeyRef.current = navKey;

    setSearchValue(docEntryParam);
    fetchDocument(docEntryParam, { byEntry: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docNav.docEntry, docNav.draftEntry, docNav.draft, pathname]);

  const fetchDocument = async (docNum: string, opts?: { isDraft?: boolean; byEntry?: boolean }) => {
    let documentData;
    const docNumInt = parseInt(docNum);

    if (isNaN(docNumInt)) {
      toast.error("Invalid Document Number entered.");
      return;
    }

    setIsLoading(true);

    try {
      const currentPath = pathname.toLowerCase();
      const isDraftNavByEntry = opts?.isDraft === true;
      const isDraftLookup = isDraftNavByEntry || currentPath.includes("/purchase/draft");

      const byEntry = opts?.byEntry ?? false;
      if (isDraftLookup) {
        documentData = isDraftNavByEntry
          ? await getDraftDocument(docNumInt)
          : (await findDraftByNumber(docNumInt, config.type)) ?? (await getDraftDocument(docNumInt));
      } else if (currentPath.includes("apdownpaymentrequest")) {
        documentData = await getAPDownPaymentRequestDocument(docNumInt, byEntry);
      } else if (currentPath.includes("apdownpaymentinvoice")) {
        documentData = await getAPDownPaymentInvoiceDocument(docNumInt, byEntry);
      } else if (currentPath.includes("purchase/request")) {
        documentData = await getPurchaseRequestDocument(docNumInt, byEntry);
      } else {
        switch (config.type) {
          case DocumentType.PurchaseRequests:
            documentData = await getPurchaseRequestDocument(docNumInt, byEntry);
            break;
          case DocumentType.PurchaseOrder:
            documentData = await getPurchaseOrderDocument(docNumInt, byEntry);
            break;
          case DocumentType.GoodsReceiptPO:
            documentData = await getPurchaseDeliveryDocument(docNumInt, byEntry);
            break;
          case DocumentType.PurchaseQuotation:
            documentData = await getPurchaseQuotationDocument(docNumInt, byEntry);
            break;
          case DocumentType.APInvoice: // covers APReserveInvoice too (same value=18)
            documentData = await getAPInvoiceDocument(docNumInt, byEntry);
            break;
          case DocumentType.APCreditMemo:
            documentData = await getAPCreditMemoDocument(docNumInt, byEntry);
            break;
          case DocumentType.GoodsReturn:
            documentData = await getGoodsReturnDocument(docNumInt, byEntry);
            break;
          case DocumentType.GoodsReturnRequest:
            documentData = await getGoodsReturnRequestDocument(docNumInt, byEntry);
            break;
          default:
            toast.error("Document type not supported.");
            return;
        }
      }

      if (documentData) {
        loadFromDocument(documentData, config.type);

        // SAP Service Layer GET omits line SerialNumbers/BatchNumbers — pull the
        // allocations from SAP so re-opening a saved document shows them.
        if (!isDraftLookup && Number(documentData.DocEntry) > 0) {
          void hydrateLineAllocations(
            config.type,
            Number(documentData.DocEntry),
            usePurchaseDocument.getState().lines,
            (patch) => {
              usePurchaseDocument.setState((s) => ({
                lines: s.lines.map((line, idx) => {
                  const key = (line as any).LineNum ?? idx;
                  return patch.has(key) ? { ...line, ...patch.get(key) } : line;
                }),
              }));
            }
          );
        }

        const resolvedDocument = await withResolvedPostedDocument(
          documentData as Record<string, unknown>,
          Number(documentData.DocEntry)
        );
        if (isDraftLookup) {
          usePurchaseDocument.getState().setLoadedDraftData(resolvedDocument);
        } else {
          usePurchaseDocument.getState().setLoadedDraftData(null);
        }
        setValue("DocDate", (resolvedDocument.DocDate as string || "").split("T")[0]);
        setValue("DocDueDate", (resolvedDocument.DocDueDate as string || "").split("T")[0]);
        setValue("TaxDate", (resolvedDocument.TaxDate as string || "").split("T")[0]);
        if (needsRequiredDate) {
          const requiredDateValue = String(resolvedDocument.RequriedDate || resolvedDocument.RequiredDate || "").split("T")[0];
          setValue("RequiredDate", requiredDateValue);
          setRequiredDate(requiredDateValue);
        }
        setValue("Comments", (resolvedDocument.Comments as string) || "");
        setComments((resolvedDocument.Comments as string) || "");
        setValue("DocStatus", (resolvedDocument.DocumentStatus as string) || (resolvedDocument.DocStatus as string) || "bost_Open");
        setValue("DocNum", resolvedDocument.DocNum);
        setValue("DocEntry", resolvedDocument.DocEntry);
        setValue("BPL_IDAssignedToInvoice", resolvedDocument.BPL_IDAssignedToInvoice ?? resolvedDocument.BPLId);
        const resolvedAuth = resolveDocAuthStatus(resolvedDocument);
        setValue("AuthorizationStatus", resolvedAuth);
        setValue("U_WP_ApprEngine", (resolvedDocument as any).U_WP_ApprEngine || "");
        setValue("U_WP_ApprStatus", resolveDocWpApprStatus(resolvedDocument, resolvedAuth));

        if (
          redirectIfWpGeneratedDraft(router, pathname, config.type, resolvedDocument)
        ) {
          return;
        }

        if (isPurchaseRequest) {
          setValue("Requester", (resolvedDocument.Requester as string) || user?.userName || "");
          setValue("RequesterName", (resolvedDocument.RequesterName as string) || user?.fullName || "");
          setValue("RequesterEmail", (resolvedDocument.RequesterEmail as string) || "");
          setValue("SendNotification", (resolvedDocument.SendNotification as string) || "tNO");
        } else {
          setValue("CardCode", (resolvedDocument.CardCode as string) || "");
          setValue("CardName", (resolvedDocument.CardName as string) || "");
        }

        const shownNumber = (resolvedDocument.DocNum as number) ?? docNumInt;
        setSearchValue(String(shownNumber));
        toast.success(`Document #${shownNumber} loaded successfully.`);
      } else {
        toast.error("Document not found.");
      }
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      toast.error(status === 404 ? "Document not found." : "Error fetching document.");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleDocumentNavigation = (event: Event) => {
      const navigation = (event as CustomEvent<{
        objectCode: number;
        docNum: string;
        handled: boolean;
        onComplete: () => void;
      }>).detail;
      if (Number(navigation.objectCode) !== Number(config.type)) return;

      navigation.handled = true;
      void fetchDocument(navigation.docNum).finally(navigation.onComplete);
    };

    window.addEventListener("portal:document-navigation", handleDocumentNavigation);
    return () => window.removeEventListener("portal:document-navigation", handleDocumentNavigation);
  }, [config.type, fetchDocument]);

  const headerFetchRef = useHeaderFetchRef();
  if (headerFetchRef) headerFetchRef.current = fetchDocument;

  const getDateLabel = (type: number) => {
    if (isPurchaseRequest) return "Valid Until";
    return dateLabel2[type] || "Due Date";
  };

  const handleSelectBP = (bp: BusinessPartner) => {
    setRequester(bp);
    setValue("CardCode", bp.CardCode);
    setValue("CardName", bp.CardName);
    setValue("listNum", bp.PriceListNum);
    setModalOpen(false);
  };

  const handleManualSearch = () => {
    const val = searchInputRef.current?.value || searchValue;
    fetchDocument(val);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        e.stopPropagation();
        setDocListModalOpen(true);
        fetchDocumentsList(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [fetchDocumentsList]);

  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      if (withholdingModalOpen || withholdingListModalOpen) {
        event.preventDefault();
        setContextMenu(null);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [withholdingModalOpen, withholdingListModalOpen]);

  const openHeaderContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    if (withholdingModalOpen || withholdingListModalOpen) {
      setContextMenu(null);
      return;
    }
    setContextMenu({ x: event.clientX, y: event.clientY });
  };

  return (
    <div className="relative flex flex-col gap-2" onContextMenu={openHeaderContextMenu}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {isPurchaseRequest ? (
            hasFieldAccess("Requester") && (
              <>
                <AppLabel className="w-28 shrink-0">Requester</AppLabel>
                <div className="flex items-center">
                  <Input
                    id="requester-field"
                    type="text"
                    {...register("Requester")}
                    className="h-8 w-48"
                    placeholder="Requester"
                    disabled
                  />
                </div>
              </>
            )
          ) : (
            hasFieldAccess("CardCode") && (
              <>
                <AppLabel className="w-28 shrink-0">Vendor</AppLabel>
                <div className="flex items-center">
                  <Input
                    id="card-code-field"
                    type="text"
                    {...register("CardCode")}
                    className="h-8 w-48 pr-10"
                    placeholder="Card Code"
                    disabled
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="ml-2 h-8 w-8 cursor-pointer"
                    onClick={() => setModalOpen(true)}
                    disabled={isHeaderDisabled}
                  >
                    <Search className="h-5 w-5" />
                  </Button>
                </div>
              </>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <Input
            ref={searchInputRef}
            type="text"
            placeholder="Search document..."
            className="h-8 w-38"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleManualSearch();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            onClick={handleManualSearch}
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Search className="h-5 w-5" />
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            onClick={() => {
              setDocumentsList([]); 
              setDocListModalOpen(true);
              fetchDocumentsList(false);
            }}
            title="List documents (Ctrl+F)"
          >
            {isLoadingList ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <List className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row justify-between gap-4">
        <div className="flex flex-col gap-2 w-full lg:w-1/2">
          {hasFieldAccess(isPurchaseRequest ? "RequesterName" : "CardName") && (
          <div className="flex items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0">
              {isPurchaseRequest ? "Requester Full Name" : "Name"}
            </AppLabel>
            <Input
              type="text"
              {...register(isPurchaseRequest ? "RequesterName" : "CardName")}
              className="h-8 w-48"
              placeholder={isPurchaseRequest ? "Requester Full Name" : "Card Name"}
              disabled
            />
          </div>
          )}

          {multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && (
          <div className="flex items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0">Branch</AppLabel>
            <Select
              value={watchedBranch ? String(watchedBranch) : ""}
              onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
              disabled={isHeaderDisabled}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>

              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Select Branch</SelectLabel>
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

          {isPurchaseRequest && (
            <>
              {hasFieldAccess("SendNotification") && (
              <div className="flex items-center w-full gap-3 pt-1">
                <div className="flex items-center h-8">
                  <input
                    type="checkbox"
                    id="send-notification-checkbox"
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    checked={watch("SendNotification") === "tYES"}
                    disabled={isHeaderDisabled}
                    onChange={(e) =>
                      setValue("SendNotification", e.target.checked ? "tYES" : "tNO", {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                  <label htmlFor="send-notification-checkbox" className="ml-2 text-xs text-slate-600 cursor-pointer select-none">
                    Send E-Mail if PO or GRPO is Added
                  </label>
                </div>
              </div>
              )}
              {hasFieldAccess("RequesterEmail") && (
              <div className="flex items-center w-full gap-3">
                <AppLabel className="w-28 shrink-0">E-mail Address</AppLabel>
                <Input
                  type="email"
                  {...register("RequesterEmail")}
                  className="h-8 w-48"
                  placeholder=""
                  disabled={isHeaderDisabled || watch("SendNotification") !== "tYES"}
                />
              </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 w-full lg:w-1/2">
          <div className="flex justify-end items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0 text-right">Status</AppLabel>
            <Select
              value={watchedStatus}
              onValueChange={(val) => {
                if (val === "bost_Close") {
                  setCloseModalOpen(true);
                  return;
                }
                setValue("DocStatus", val);
              }}
              disabled={isHeaderDisabled || !isLoadedDocument}
            >
              <SelectTrigger className="w-48">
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

          {hasFieldAccess("DocDate") && (
          <div className="flex justify-end items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0 text-right">Posting Date</AppLabel>
            <Input type="date" {...register("DocDate")} className="h-8 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("DocDate").onChange(e);
              setDocDate(e.target.value);
            }} />
          </div>
          )}

          {hasFieldAccess("DocDueDate") && (
          <div className="flex justify-end items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0 text-right">
              {getDateLabel(config.type)}
            </AppLabel>
            <Input type="date" {...register("DocDueDate")} className="h-8 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("DocDueDate").onChange(e);
              setDocDueDate(e.target.value);
            }} />
          </div>
          )}

          {hasFieldAccess("TaxDate") && (
          <div className="flex justify-end items-center w-full gap-3">
            <AppLabel className="w-28 shrink-0 text-right">Document Date</AppLabel>
            <Input type="date" {...register("TaxDate")} className="h-8 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("TaxDate").onChange(e);
              setTaxDate(e.target.value);
            }} />
          </div>
          )}

          {needsRequiredDate && hasFieldAccess("RequiredDate") && (
            <div className="flex justify-end items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0 text-right">Required Date</AppLabel>
              <Input type="date" {...register("RequiredDate")} className="h-8 w-48" disabled={isHeaderDisabled} onChange={(e) => {
                register("RequiredDate").onChange(e);
                setRequiredDate(e.target.value);
              }} />
            </div>
          )}
        </div>
        {!isPurchaseRequest && (
          <BusinessPartnerSelectorDialog
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            onSelect={handleSelectBP}
            cardType="cSupplier"
          />
        )}
        <GenericModal
          title={`Select ${getResourceName(config.type, pathname).replace(/([A-Z])/g, ' $1').trim()}`}
          open={docListModalOpen}
          onClose={() => setDocListModalOpen(false)}
          onSelect={(val) => {
            fetchDocument(val.toString(), { byEntry: false });
            setDocListModalOpen(false);
          }}
          data={documentsList}
          getSelectValue={(item) => item.DocNum}
          columns={[
            { key: "DocNum", label: "Doc Num" },
            { key: "CardCode", label: "Vendor Code" },
            { key: "CardName", label: "Vendor Name" },
            { key: "DocDate", label: "Date" },
            { key: "DocTotal", label: "Total" },
            { key: "DocumentStatus", label: "Status" },
          ]}
          isLoading={isLoadingList}
          onLoadMore={() => fetchDocumentsList(true, listSearch)}
          hasMore={hasMore}
          onSearch={(value) => {
            setListSearch(value);
            setDocumentsList([]);
            setSkip(0);
            setIsLoadingList(true);
            debouncedFetchDocumentsList(value);
          }}
          searchValue={listSearch}
        />

        <ConfirmationModal
          open={closeModalOpen}
          onOpenChange={setCloseModalOpen}
          title="Close Document"
          description={`Are you sure you want to close this ${config.title}? Once closed, it cannot be edited.`}
          cancelText="No"
          confirmText="Yes"
          onConfirm={() => {
            if (docEntry) {
              handleCloseDocument(Number(docEntry));
            }
          }}
          onCancel={() => setCloseModalOpen(false)}
        />

        <Dialog
          open={withholdingModalOpen}
          onOpenChange={(open) => {
            setWithholdingModalOpen(open);
            if (open) setContextMenu(null);
          }}
        >
          <DialogContent className="!w-[55vw] !max-w-[85vw] sm:!max-w-[95vw] h-[65vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Withholding Details</DialogTitle>
            </DialogHeader>

            <div className="overflow-x-auto rounded-md border border-neutral-200">
              <table className="w-full min-w-[1500px] table-fixed text-sm">
                <thead className="bg-neutral-100">
                  <tr>
                    <th className="w-[150px] border-b px-3 py-2 text-left">Code</th>
                    <th className="w-[120px] border-b px-3 py-2 text-left">Name</th>
                    <th className="w-[100px] border-b px-3 py-2 text-right">Rate</th>
                    <th className="w-[120px] border-b px-3 py-2 text-right">Base Amount</th>
                    <th className="w-[140px] border-b px-3 py-2 text-right">Taxable Amount</th>
                    <th className="w-[140px] border-b px-3 py-2 text-right">WTax Amount</th>
                    <th className="w-[100px] border-b px-3 py-2 text-left">Category</th>
                    <th className="w-[110px] border-b px-3 py-2 text-left">Base Type</th>
                    <th className="w-[100px] border-b px-3 py-2 text-left">Criteria</th>
                    <th className="w-[120px] border-b px-3 py-2 text-left">Rounding Type</th>
                    <th className="w-[170px] border-b px-3 py-2 text-left">Account</th>
                  </tr>
                </thead>
                <tbody>
                  {withholdingRows.map((row) => (
                    <tr key={row.id} className="group">
                      <td className="border-b px-2 py-2">
                        <div className="flex items-center gap-1">
                          <Input
                            value={row.code}
                            onChange={(e) => updateWithholdingRow(row.id, "code", e.target.value)}
                            placeholder="Code"
                            className="h-8 min-w-0 flex-1 px-2"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() => {
                              setActiveWithholdingRowId(row.id);
                              setWithholdingSearch(row.code);
                              setContextMenu(null);
                              setWithholdingModalOpen(false);
                              setWithholdingListModalOpen(true);
                            }}
                            title="Select withholding tax code"
                          >
                            <Search className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-red-600 opacity-70 hover:text-red-700"
                            onClick={() => removeWithholdingRow(row.id)}
                            title="Remove row"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                      {[
                        ["name", "Name"],
                        ["rate", "Rate"],
                        ["baseAmount", "Base Amount"],
                        ["taxableAmount", "Taxable Amount"],
                        ["wtaxAmount", "WTax Amount"],
                        ["category", "Category"],
                        ["baseType", "Base Type"],
                        ["criteria", "Criteria"],
                        ["roundingType", "Rounding Type"],
                        ["account", "Account"],
                      ].map(([field, label]) => (
                        <td key={field} className="border-b px-2 py-2">
                          <Input
                            value={row[field]}
                            onChange={(e) => updateWithholdingRow(row.id, field, e.target.value)}
                            placeholder={label}
                            className="h-8 min-w-24"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DialogFooter className="justify-between sm:justify-between">
              <Button type="button" variant="outline" onClick={addWithholdingRow}>
                <Plus className="mr-2 h-4 w-4" />
                Add Row
              </Button>
              <Button type="button" variant="outline" onClick={() => setWithholdingModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={withholdingListModalOpen}
          onOpenChange={(open) => {
            setWithholdingListModalOpen(open);
            if (open) setContextMenu(null);
          }}
        >
          <DialogContent className="max-h-[70vh] max-w-xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Select Withholding Tax Code</DialogTitle>
            </DialogHeader>
            <Input
              value={withholdingSearch}
              onChange={(e) => setWithholdingSearch(e.target.value)}
              placeholder="Search code or name..."
              className="h-9"
            />
            <div className="w-full overflow-hidden rounded-md border border-neutral-200">
              <div className="max-h-[350px] w-full overflow-x-auto overflow-y-auto">
                <table className="w-full min-w-[600px] table-fixed text-sm">
                  <thead className="sticky top-0 z-10 bg-neutral-100">
                    <tr>
                      <th className="w-[120px] border-b px-3 py-3 text-left">Code</th>
                      <th className="w-[120px] border-b px-3 py-3 text-left">Name</th>
                      <th className="w-[100px] border-b px-3 py-3 text-right">Rate</th>
                      <th className="w-[100px] border-b px-3 py-3 text-right">Effect Date</th>
                      <th className="w-[100px] border-b px-3 py-3 text-right">Currency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {withholdingList
                      .filter((item) =>
                        `${item.WTCode || ""} ${item.Name || ""}`
                          .toLowerCase()
                          .includes(withholdingSearch.toLowerCase().trim()),
                      )
                      .map((item) => (
                        <tr
                          key={item.WTCode}
                          className="cursor-pointer border-t hover:bg-neutral-50"
                          onClick={() => {
                            const code = String(item.WTCode || "");
                            setWithholdingRows((rows) =>
                              rows.map((row) =>
                                row.id === activeWithholdingRowId
                                  ? { ...row, code, name: String(item.Name || ""), rate: String(item.Rate ?? "") }
                                  : row,
                              ),
                            );
                            setWithholdingListModalOpen(false);
                          }}
                        >
                          <td className="truncate px-3 py-2">{item.WTCode}</td>
                          <td className="truncate px-3 py-2">{item.Name}</td>
                          <td className="px-3 py-2 text-right">{item.Rate ?? "-"}</td>
                          <td className="px-3 py-2 text-right">{item.EffectDate ?? "-"}</td>
                          <td className="px-3 py-2 text-right">{item.Currency ?? "-"}</td>
                        </tr>
                      ))}
                    {withholdingList.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-neutral-500">
                          No withholding tax codes available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWithholdingListModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {contextMenu && (
          <div
            ref={headerMenuRef}
            className="fixed z-[80] w-72 rounded-lg border border-neutral-200/80 bg-white p-1 shadow-lg"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <div className="border-b border-neutral-100 px-3 py-2 text-xs text-neutral-500">
              A/P Invoice
            </div>
            {config.type === DocumentType.APInvoice && (
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-neutral-100"
                onClick={() => {
                  setWithholdingModalOpen(true);
                  setContextMenu(null);
                }}
              >
                <FileText className="h-4 w-4" /> Withholding Details
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
