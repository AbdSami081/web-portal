import React, { useState, useEffect, useCallback, useRef } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { toDateInputValue, toTimeInputValue, isUdfFieldAllowed } from "@/components/shared/UDFSheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppLabel } from "@/components/Custom/AppLabel";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { Loader2, Search, List } from "lucide-react";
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
  cancelPurchaseOrder,
  cancelPurchaseQuotation,
  cancelPurchaseRequest,
  cancelPurchaseDeliveryNote,
  cancelPurchaseInvoice,
  cancelPurchaseReturn,
  cancelPurchaseCreditNote,
  cancelPurchaseDownPayment,
  cancelGoodsReturnRequest,
  cancelReservePurchaseInvoice,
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
import { usePurchaseDocConfig, useHeaderFetchRef, useHeaderCloseRef, useHeaderCancelRef } from "../purchase/PurchaseDocumentLayout";
import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { UicFieldGrid, UicFieldSlot } from "@/components/ui-customization/UicFieldSlot";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { toast } from "sonner";
import { getDocumentsList } from "@/api+/sap/common/documentService";
import { resolveUserNames } from "@/lib/sap/helpers/userNameCache";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { DocumentType } from "@/types/master/DocumentType";
import { getDraftDocument, findDraftByNumber } from "@/api+/sap/draft/draftService";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { usePathname, useRouter } from "next/navigation";
import { useDocNavParams } from "@/lib/docNavParams";
import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";
import { useAuth } from "@/context/authContext";
import { getAdminSettings } from "@/api+/sap/administration/administrationService";
import { useBranchStore } from "@/stores/useBranchStore";
import { useUDFStore } from "@/stores/useUDFStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { hydrateLineAllocations } from "@/lib/sap/helpers/hydrateLineAllocations";
import { useDefaultSeries } from "@/hooks/useDefaultSeries";
import { useSeriesName } from "@/hooks/useSeriesName";
import { resolveSeriesObjectCode } from "@/lib/sap/helpers/seriesObjectCode";
import { hydrateLineOnHand } from "@/lib/sap/helpers/onHandHelper";
import { resolveDocAuthStatus, resolveDocWpApprStatus } from "@/lib/approval/approvalHeaderBadge";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { getBusinessPartnerFull, getWithholdingTaxCodes } from "@/api+/sap/master-data/withholdingTax/withholdingTaxService";

const statusMap: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
};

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
    control,
  } = useFormContext();
  const { requester, setRequester, loadFromDocument, setDocDate, setDocDueDate, setTaxDate, setRequiredDate, setComments, currency, setCurrency, fieldAccess, setSeriesError } = usePurchaseDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const { isFieldVisible: isUicVisible, hasFieldPosition, getFieldZone, getFieldCaption: getUicCaption, isFieldMandatory: isUicMandatory, getFieldAlignment } = useUicConfig();
  const { enabled: uicEditing, fields: uicEditFields } = useUicEditContext();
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
  const seriesResult = useDefaultSeries(resolveSeriesObjectCode(config.type, pathname), { skip: !!isLoadedDocument });
  const loadedSeriesName = useSeriesName(resolveSeriesObjectCode(config.type, pathname), watch("Series"), { skip: !isLoadedDocument });
  useEffect(() => {
    setSeriesError(isLoadedDocument ? null : seriesResult.error);
  }, [isLoadedDocument, seriesResult.error, setSeriesError]);
  useEffect(() => {
    if (!isLoadedDocument && seriesResult.series != null) {
      setValue("Series", seriesResult.series);
    }
  }, [isLoadedDocument, seriesResult.series, setValue]);
  // AP Invoice/Credit Memo are locked to a Comments/Attachments-only update once posted
  // (PostedDocumentUpdateDto on the backend - the Vendor can never actually be changed
  // on an existing one of these), so disable the picker once the document is loaded.
  const isBpSelectionLocked =
    !!isLoadedDocument &&
    ((config.type as number) === DocumentType.APInvoice ||
      (config.type as number) === DocumentType.APCreditMemo);

  const { allowedActions } = useDocumentRights(config.type);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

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

  const cancelDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.PurchaseOrder: return cancelPurchaseOrder(entry);
      case DocumentType.PurchaseQuotation: return cancelPurchaseQuotation(entry);
      case DocumentType.PurchaseRequests:
        return pathname.toLowerCase().includes("apdownpaymentrequest")
          ? cancelPurchaseDownPayment(entry)
          : cancelPurchaseRequest(entry);
      case DocumentType.GoodsReceiptPO: return cancelPurchaseDeliveryNote(entry);
      case DocumentType.APInvoice: return cancelPurchaseInvoice(entry);
      case DocumentType.GoodsReturn: return cancelPurchaseReturn(entry);
      case DocumentType.APCreditMemo: return cancelPurchaseCreditNote(entry);
      case DocumentType.APDownPaymentInvoice: return cancelPurchaseDownPayment(entry);
      case DocumentType.GoodsReturnRequest: return cancelGoodsReturnRequest(entry);
      case DocumentType.APReserveInvoice: return cancelReservePurchaseInvoice(entry);
      default: return Promise.reject(new Error("Cancel is not supported for this document type"));
    }
  };

  const handleCancelDocument = async (entry: number) => {
    if (isCancelling) return;
    if (!allowedActions.includes("CancelDocument")) {
      toast.error("You don't have rights to cancel document. Contact Portal Administration.");
      setCancelModalOpen(false);
      return;
    }
    setIsCancelling(true);
    try {
      await cancelDocumentByType(config.type as number, entry);
      toast.success("Document cancelled successfully");
      setValue("DocStatus", "bost_Close");
      await fetchDocument(String(watch("DocNum") ?? ""));
    } catch (error: any) {
      toast.error(
        error?.response?.data?.error || error?.response?.data?.message || "Failed to cancel document"
      );
    } finally {
      setIsCancelling(false);
      setCancelModalOpen(false);
    }
  };

  const headerCloseRef = useHeaderCloseRef();
  useEffect(() => {
    if (!headerCloseRef) return;
    headerCloseRef.current = () => {
      if (isHeaderDisabled || !isLoadedDocument) return;
      setCloseModalOpen(true);
    };
    return () => {
      headerCloseRef.current = null;
    };
  }, [headerCloseRef, isHeaderDisabled, isLoadedDocument]);

  const headerCancelRef = useHeaderCancelRef();
  useEffect(() => {
    if (!headerCancelRef) return;
    headerCancelRef.current = () => {
      if (isHeaderDisabled || !isLoadedDocument) return;
      setCancelModalOpen(true);
    };
    return () => {
      headerCancelRef.current = null;
    };
  }, [headerCancelRef, isHeaderDisabled, isLoadedDocument]);

  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled, WithholdingTaxPHandle, systemCurrency, loaded: approvalSettingsLoaded } = useApprovalSettings();

  useEffect(() => {
    if (!systemCurrency || requester || isLoadedDocument) return;
    setCurrency(systemCurrency);
  }, [systemCurrency]);
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  const watchedDocDate = watch("DocDate");
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const setBpWTaxInfo = useWithholdingTaxStore((s) => s.setBpInfo);
  const clearWTaxRows = useWithholdingTaxStore((s) => s.clearRows);
  const recalculateWTaxForPostingDateChange = useWithholdingTaxStore((s) => s.recalculateForPostingDateChange);
  const wtaxRows = useWithholdingTaxStore((s) => s.rows);
  const isApplicableWTaxDocType =
    (config.type as number) === DocumentType.APInvoice ||
    (config.type as number) === DocumentType.APCreditMemo ||
    (config.type as number) === DocumentType.APDownPaymentInvoice;
  const isWTaxUiEnabled =
    isApplicableWTaxDocType &&
    approvalSettingsLoaded &&
    WithholdingTaxPHandle === "Y" &&
    bpSubjectToWithholdingTax === "boYES";

  useEffect(() => {
    if (isWTaxUiEnabled && watchedDocDate && wtaxRows.length > 0) {
      recalculateWTaxForPostingDateChange(watchedDocDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedDocDate]);

  const watchedCardCode = watch("CardCode");
  const wtaxBpCardCodeRef = useRef("");

  useEffect(() => {
    const cardCode = String(watchedCardCode || "");
    if (!isApplicableWTaxDocType || !cardCode) return;
    if (wtaxBpCardCodeRef.current === cardCode) return;
    wtaxBpCardCodeRef.current = cardCode;

    getBusinessPartnerFull(cardCode).then((full) => {
      if (wtaxBpCardCodeRef.current !== cardCode) return;
      setBpWTaxInfo(
        full?.SubjectToWithholdingTax,
        (full?.BPWithholdingTaxCollection || []).map((c) => c.WTCode),
        full?.AccrualCriteria
      );
    });
  }, [watchedCardCode, isApplicableWTaxDocType, setBpWTaxInfo]);

  useEffect(() => {
    if (multiBranchEnabled && !isLoadedDocument && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [multiBranchEnabled, isLoadedDocument, watchedBranch, sessionDefaultBranch, setValue]);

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

  const searchRequestIdRef = useRef(0);
  const fetchDocumentRequestIdRef = useRef(0);

  useEffect(() => {
    if (isPurchaseRequest) {
      getAdminSettings().then((settings) => {
        if (settings?.notifyRqr || settings?.NotifyRequester) {
          setNotifyRqr(settings.notifyRqr || settings.NotifyRequester);
        }
      });
    }
  }, [isPurchaseRequest]);
  const isGenuinelyNewRequest =
    !isLoadedDocument && !docNav.docEntry && !docNav.draftEntry && docNav.draft !== "1";

  useEffect(() => {
    if (isPurchaseRequest && user && isGenuinelyNewRequest) {
      if (!watch("Requester")) {
        setValue("Requester", user.userName || user.empId || "");
      }
      if (!watch("RequesterName")) {
        setValue("RequesterName", user.fullName || user.userName || "");
      }
    }
  }, [isPurchaseRequest, user, isGenuinelyNewRequest, setValue, watch]);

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
        const currentCardCode = watch("CardCode");
        const data = await getDocumentsList(
          resourceName,
          currentSkip,
          PAGE_SIZE,
          searchText,
          undefined,
          currentCardCode || undefined,
        );

        if (requestId !== searchRequestIdRef.current) return;

        const mapped = (data || []).map((d: any) => ({
          ...d,
          DocumentStatus:
            d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
          RequiredDate: d.RequriedDate ?? d.RequiredDate,
        }));
        const newDocs = await resolveUserNames(mapped);
        newDocs.sort((a: { DocNum?: number }, b: { DocNum?: number }) => Number(b.DocNum ?? 0) - Number(a.DocNum ?? 0));

        if (requestId !== searchRequestIdRef.current) return;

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
          toast.error(getSapErrorMessage(error));
        }
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setIsLoadingList(false);
        }
      }
    },
    [config.type, skip, PAGE_SIZE, pathname, watch],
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

    const requestId = ++fetchDocumentRequestIdRef.current;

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

      if (requestId !== fetchDocumentRequestIdRef.current) return;

      if (documentData) {
        loadFromDocument(documentData, config.type);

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

        // SAP's document GET never carries current warehouse stock on a line - re-run
        // the same On Hand lookup the item picker does, so a reloaded document doesn't
        // show "Qty In Whs" as blank/0 for every line.
        void hydrateLineOnHand(usePurchaseDocument.getState().lines, (patch) => {
          usePurchaseDocument.setState((s) => ({
            lines: s.lines.map((line, idx) =>
              patch.has(idx) ? { ...line, ...patch.get(idx) } : line
            ),
          }));
        });

        const resolvedDocument = await withResolvedPostedDocument(
          documentData as Record<string, unknown>,
          Number(documentData.DocEntry)
        );
        if (requestId !== fetchDocumentRequestIdRef.current) return;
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
        } else {
          setValue("RequiredDate", "");
          setRequiredDate("");
        }
        setValue("Comments", (resolvedDocument.Comments as string) || "");
        setComments((resolvedDocument.Comments as string) || "");
        setValue("JournalMemo", ((resolvedDocument as any).JournalMemo as string) || "");
        setValue("DocStatus", (resolvedDocument.DocumentStatus as string) || (resolvedDocument.DocStatus as string) || "bost_Open");
        setValue("DocNum", resolvedDocument.DocNum);
        setValue("DocEntry", resolvedDocument.DocEntry);
        setValue("Series", (resolvedDocument as any).Series);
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
          // Never fall back to the current viewer's identity here - this is loading an
          // EXISTING document, so whatever it actually has (even blank) is the truth. Someone
          // else approving/viewing Nadeem's request must never see their own name written
          // over his.
          setValue("Requester", (resolvedDocument.Requester as string) || "");
          setValue("RequesterName", (resolvedDocument.RequesterName as string) || "");
          setValue("RequesterEmail", (resolvedDocument.RequesterEmail as string) || "");
          setValue("SendNotification", (resolvedDocument.SendNotification as string) || "tNO");
        } else {
          setValue("CardCode", (resolvedDocument.CardCode as string) || "");
          setValue("CardName", (resolvedDocument.CardName as string) || "");
          setValue("NumAtCard", (resolvedDocument as any).NumAtCard || "");

          const cardCodeForWTax = String(resolvedDocument.CardCode || "");
          if (cardCodeForWTax) {
            const savedWTax = (resolvedDocument as any).WithholdingTaxDataCollection as
              | { WTCode: string; TaxableAmount: number; WTAmount: number }[]
              | undefined;
            const savedWTaxCodes = Array.from(new Set((savedWTax || []).map((r) => r.WTCode)));

            wtaxBpCardCodeRef.current = cardCodeForWTax;
            Promise.all([
              getBusinessPartnerFull(cardCodeForWTax),
              savedWTaxCodes.length > 0 ? getWithholdingTaxCodes(savedWTaxCodes) : Promise.resolve([]),
            ])
              .then(([full, defs]) => {
                setBpWTaxInfo(
                  full?.SubjectToWithholdingTax,
                  (full?.BPWithholdingTaxCollection || []).map((c) => c.WTCode),
                  full?.AccrualCriteria
                );

                if (savedWTax && savedWTax.length > 0) {
                  const defsByCode = Object.fromEntries(defs.map((d) => [d.WTCode, d]));
                  useWithholdingTaxStore.getState().hydrateFromSaved(
                    savedWTax,
                    defsByCode,
                    String(resolvedDocument.DocDate || "").split("T")[0],
                    usePurchaseDocument.getState().lines,
                    (resolvedDocument as any).DocCurrency
                  );
                }
              })
              .catch((error) => {
                console.error("Could not load withholding tax details for the document", error);
              });
          }
        }

        const shownNumber = (resolvedDocument.DocNum as number) ?? docNumInt;
        setSearchValue(String(shownNumber));
        toast.success(`Document #${shownNumber} loaded successfully.`);
      } else {
        toast.error("Document not found.");
      }
    } catch (error) {
      if (requestId === fetchDocumentRequestIdRef.current) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        toast.error(status === 404 ? "Document not found." : "Error fetching document.");
        console.error(error);
      }
    } finally {
      if (requestId === fetchDocumentRequestIdRef.current) {
        setIsLoading(false);
      }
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

    if (bp.Currency) {
      setCurrency(bp.Currency === "##" ? systemCurrency || "USD" : bp.Currency);
    }

    setModalOpen(false);

    // Any existing WTax rows belonged to the previous vendor - clear them immediately.
    // Don't pre-clear bpSubjectToWithholdingTax/allowed codes here though: that would
    // hide the footer/menu for a moment even when the newly selected vendor also turns
    // out to be WTax-liable, causing a visible hide-then-show flicker. Just overwrite
    // once the fetch resolves.
    clearWTaxRows();
    wtaxBpCardCodeRef.current = bp.CardCode;
    getBusinessPartnerFull(bp.CardCode).then((full) => {
      setBpWTaxInfo(
        full?.SubjectToWithholdingTax,
        (full?.BPWithholdingTaxCollection || []).map((c) => c.WTCode),
        full?.AccrualCriteria
      );
    });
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

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {isPurchaseRequest ? (
            hasFieldAccess("Requester") && isUicVisible("Requester") && (
              <>
                <AppLabel className="w-28 shrink-0">
                  {getUicCaption("Requester", "Requester")}
                  {isUicMandatory("Requester") && <span className="text-rose-500 ml-0.5">*</span>}
                </AppLabel>
                <div className="flex items-center">
                  <Input
                    id="requester-field"
                    type="text"
                    {...register("Requester")}
                    className="h-7 w-48"
                    placeholder="Requester"
                    disabled
                  />
                </div>
              </>
            )
          ) : (
            hasFieldAccess("CardCode") && isUicVisible("CardCode") && (
              <>
                <AppLabel className="w-28 shrink-0">
                  {getUicCaption("CardCode", "Vendor")}
                  {isUicMandatory("CardCode") && <span className="text-rose-500 ml-0.5">*</span>}
                </AppLabel>
                <div className="flex items-center">
                  <Input
                    id="card-code-field"
                    type="text"
                    {...register("CardCode")}
                    className="h-7 w-48 pr-10"
                    placeholder="Card Code"
                    disabled
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="ml-2 h-7 w-7 cursor-pointer"
                    onClick={() => setModalOpen(true)}
                    disabled={isHeaderDisabled || isBpSelectionLocked}
                  >
                    <Search className="h-5 w-5" />
                  </Button>
                </div>
              </>
            )
          )}
        </div>

        <div className="flex max-w-full items-center justify-end gap-1">
          <Input
            ref={searchInputRef}
            type="text"
            placeholder="Search document..."
            className="h-7 w-32 min-w-0"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            disabled={isLoading}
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
            className="h-7 w-7 cursor-pointer"
            onClick={handleManualSearch}
            disabled={isLoading}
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
            className="h-7 w-7 cursor-pointer"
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
        <div className="flex flex-col gap-1 w-full lg:w-1/2">
          {hasFieldAccess(isPurchaseRequest ? "RequesterName" : "CardName") && (
          <div className="flex items-center w-full gap-2">
            <AppLabel className="w-28 shrink-0">
              {isPurchaseRequest ? "Requester Full Name" : "Name"}
            </AppLabel>
            <Input
              type="text"
              {...register(isPurchaseRequest ? "RequesterName" : "CardName")}
              className="h-7 w-48"
              placeholder={isPurchaseRequest ? "Requester Full Name" : "Card Name"}
              disabled
            />
          </div>
          )}

          {!isPurchaseRequest && hasFieldAccess("NumAtCard") && (
          <div className="flex items-center w-full gap-2">
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("NumAtCard", "Vendor Ref. No.")}
            </AppLabel>
            <Input type="text" {...register("NumAtCard")} className="h-7 w-48" disabled={isHeaderDisabled} />
          </div>
          )}

          {!isPurchaseRequest && hasFieldAccess("DocCurrency") && (
          <div className="flex items-center w-full gap-2">
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("DocCurrency", "Currency")}
            </AppLabel>
            <Input type="text" value={currency || ""} className="h-7 w-48" disabled readOnly />
          </div>
          )}

          {multiBranchEnabled && hasFieldAccess("BPL_IDAssignedToInvoice") && isUicVisible("BPL_IDAssignedToInvoice") && (
          <div className="flex items-center w-full gap-2">
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("BPL_IDAssignedToInvoice", "Branch")}
              {isUicMandatory("BPL_IDAssignedToInvoice") && <span className="text-rose-500 ml-0.5">*</span>}
            </AppLabel>
            <Select
              value={watchedBranch ? String(watchedBranch) : ""}
              onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
              disabled={isHeaderDisabled}
            >
              <SelectTrigger className="w-48 data-[size=default]:h-7">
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
              {hasFieldAccess("SendNotification") && isUicVisible("SendNotification") && (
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
              {hasFieldAccess("RequesterEmail") && isUicVisible("RequesterEmail") && (
              <div className="flex items-center w-full gap-2">
                <AppLabel className="w-28 shrink-0">
                  {getUicCaption("RequesterEmail", "E-mail Address")}
                  {isUicMandatory("RequesterEmail") && <span className="text-rose-500 ml-0.5">*</span>}
                </AppLabel>
                <Input
                  type="email"
                  {...register("RequesterEmail")}
                  className="h-7 w-48"
                  placeholder=""
                  disabled={isHeaderDisabled || watch("SendNotification") !== "tYES"}
                />
              </div>
              )}
            </>
          )}
        </div>

        <UicFieldGrid variant="stack" className="flex flex-col gap-1 w-full lg:w-1/2">
          {hasFieldAccess("Series") && isUicVisible("Series") &&
            getFieldSettings(config.type, "headerFieds", "Series").visible !== false && (
            <UicFieldSlot fieldKey="Series" defaultOrder={5}>
            <div className="flex items-center w-full gap-3 justify-end">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("Series", "Series")}
              </AppLabel>
              <Input
                value={
                  isLoadedDocument
                    ? loadedSeriesName.loading
                      ? "Loading..."
                      : loadedSeriesName.name || String(watch("Series") ?? "")
                    : seriesResult.loading
                      ? "Loading..."
                      : seriesResult.seriesName || String(seriesResult.series ?? "")
                }
                className="h-7 w-48"
                disabled
                readOnly
              />
            </div>
            </UicFieldSlot>
          )}

          <div className="flex justify-end items-center w-full gap-2">
            <AppLabel className="w-28 shrink-0">Status</AppLabel>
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
              <SelectTrigger className="w-48 data-[size=default]:h-7">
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

          {hasFieldAccess("DocDate") && isUicVisible("DocDate") && (
          <UicFieldSlot fieldKey="DocDate" defaultOrder={20}>
          <div className={`flex items-center w-full gap-3 ${getFieldAlignment("DocDate", "Right") === "Left" ? "justify-start" : getFieldAlignment("DocDate", "Right") === "Center" ? "justify-center" : "justify-end"}`}>
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("DocDate", "Posting Date")}
              {isUicMandatory("DocDate") && <span className="text-rose-500 ml-0.5">*</span>}
            </AppLabel>
            <Input type="date" {...register("DocDate")} className="h-7 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("DocDate").onChange(e);
              setDocDate(e.target.value);
            }} />
          </div>
          </UicFieldSlot>
          )}

          {hasFieldAccess("DocDueDate") && isUicVisible("DocDueDate") && (
          <UicFieldSlot fieldKey="DocDueDate" defaultOrder={30}>
          <div className={`flex items-center w-full gap-3 ${getFieldAlignment("DocDueDate", "Right") === "Left" ? "justify-start" : getFieldAlignment("DocDueDate", "Right") === "Center" ? "justify-center" : "justify-end"}`}>
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("DocDueDate", getDateLabel(config.type))}
              {isUicMandatory("DocDueDate") && <span className="text-rose-500 ml-0.5">*</span>}
            </AppLabel>
            <Input type="date" {...register("DocDueDate")} className="h-7 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("DocDueDate").onChange(e);
              setDocDueDate(e.target.value);
            }} />
          </div>
          </UicFieldSlot>
          )}

          {hasFieldAccess("TaxDate") && isUicVisible("TaxDate") && (
          <UicFieldSlot fieldKey="TaxDate" defaultOrder={40}>
          <div className={`flex items-center w-full gap-3 ${getFieldAlignment("TaxDate", "Right") === "Left" ? "justify-start" : getFieldAlignment("TaxDate", "Right") === "Center" ? "justify-center" : "justify-end"}`}>
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("TaxDate", "Document Date")}
              {isUicMandatory("TaxDate") && <span className="text-rose-500 ml-0.5">*</span>}
            </AppLabel>
            <Input type="date" {...register("TaxDate")} className="h-7 w-48" disabled={isHeaderDisabled} onChange={(e) => {
              register("TaxDate").onChange(e);
              setTaxDate(e.target.value);
            }} />
          </div>
          </UicFieldSlot>
          )}

          {needsRequiredDate && hasFieldAccess("RequiredDate") && isUicVisible("RequiredDate") && (
            <UicFieldSlot fieldKey="RequiredDate" defaultOrder={50}>
            <div className={`flex items-center w-full gap-3 ${getFieldAlignment("RequiredDate", "Right") === "Left" ? "justify-start" : getFieldAlignment("RequiredDate", "Right") === "Center" ? "justify-center" : "justify-end"}`}>
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("RequiredDate", "Required Date")}
                {isUicMandatory("RequiredDate") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input type="date" {...register("RequiredDate")} className="h-7 w-48" disabled={isHeaderDisabled} onChange={(e) => {
                register("RequiredDate").onChange(e);
                setRequiredDate(e.target.value);
              }} />
            </div>
            </UicFieldSlot>
          )}

          
          {(useUDFStore((state) => state.definitions[config.type]) || []).map((udf: any) => {
            const fieldKey = `U_${udf.Name}`;
            const isPlaced = uicEditing
              ? !!uicEditFields[fieldKey] && uicEditFields[fieldKey].zone === "Header"
              : hasFieldPosition(fieldKey) && getFieldZone(fieldKey) === "Header";
            if (!isPlaced || !isUdfFieldAllowed(fieldKey, fieldAccess) || !isUicVisible(fieldKey)) return null;

            const alignClass = getFieldAlignment(fieldKey, "Right") === "Left" ? "justify-start" : getFieldAlignment(fieldKey, "Right") === "Center" ? "justify-center" : "justify-end";

            const label = (
              <AppLabel className="w-28 shrink-0">
                {getUicCaption(fieldKey, udf.Description || fieldKey)}
                {isUicMandatory(fieldKey) && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
            );

            let control_: React.ReactNode;
            if (udf.SubType === "st_Checkbox") {
              control_ = (
                <Controller
                  control={control}
                  name={fieldKey}
                  render={({ field }) => (
                    <Checkbox
                      checked={field.value === "Y" || field.value === "tYES" || field.value === true}
                      onCheckedChange={(checked) => field.onChange(checked ? "Y" : "N")}
                      disabled={isHeaderDisabled}
                    />
                  )}
                />
              );
            } else if (udf.ValidValuesMD && udf.ValidValuesMD.length > 0) {
              control_ = (
                <Controller
                  control={control}
                  name={fieldKey}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={(field.value as string) || ""} disabled={isHeaderDisabled}>
                      <SelectTrigger className="h-7 w-48">
                        <SelectValue placeholder={`Select ${udf.Description}`} />
                      </SelectTrigger>
                      <SelectContent>
                        {udf.ValidValuesMD.map((vv: any) => (
                          <SelectItem key={vv.Value} value={vv.Value}>
                            {vv.Description}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              );
            } else if (udf.Type === "db_Date" && udf.SubType === "st_Time") {
              control_ = (
                <Controller
                  control={control}
                  name={fieldKey}
                  render={({ field }) => (
                    <Input
                      type="time"
                      value={toTimeInputValue(field.value)}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="h-7 w-48"
                      disabled={isHeaderDisabled}
                    />
                  )}
                />
              );
            } else if (udf.Type === "db_Date") {
              control_ = (
                <Controller
                  control={control}
                  name={fieldKey}
                  render={({ field }) => (
                    <Input
                      type="date"
                      value={toDateInputValue(field.value)}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="h-7 w-48"
                      disabled={isHeaderDisabled}
                    />
                  )}
                />
              );
            } else {
              const isNumeric = udf.Type === "db_Numeric" || udf.Type === "db_Float";
              control_ = (
                <Input
                  type={isNumeric ? "number" : "text"}
                  {...register(fieldKey)}
                  className="h-7 w-48"
                  placeholder={udf.Description || fieldKey}
                  disabled={isHeaderDisabled}
                />
              );
            }

            return (
              <UicFieldSlot key={fieldKey} fieldKey={fieldKey} defaultOrder={999 + (udf.FieldID || 0)}>
                <div className={`flex items-center w-full gap-3 ${alignClass}`}>
                  {label}
                  {control_}
                </div>
              </UicFieldSlot>
            );
          })}
        </UicFieldGrid>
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
            { key: "RequiredDate", label: "Required Date" },
            { key: "DocTotal", label: "Total" },
            { key: "DocumentStatus", label: "Status" },
            { key: "OriginatorName", label: "Originator" },
            { key: "Comments", label: "Remarks" },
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

        <ConfirmationModal
          open={cancelModalOpen}
          onOpenChange={setCancelModalOpen}
          title="Cancel Document"
          description={`Are you sure you want to cancel this ${config.title}? SAP marks it as cancelled and it can no longer be used.`}
          cancelText="No"
          confirmText="Yes"
          onConfirm={() => {
            if (docEntry) {
              handleCancelDocument(Number(docEntry));
            }
          }}
          onCancel={() => setCancelModalOpen(false)}
        />
      </div>
    </div>
  );
}
