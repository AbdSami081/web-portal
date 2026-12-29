import React, { useState, useEffect, useCallback, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { Loader2, Search } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useSalesDocConfig, useHeaderFetchRef } from "./SalesDocumentLayout";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { toast } from "sonner";
import { getDocumentsList, getQuotationDocument, getSalesDeliveryDocument, getSalesOrderDocument, getARInvoiceDocument, getSalesReturnDocument, getDraftDocument, closeQuotation, closeSalesOrder, closeDeliveryNote, closeARInvoice, closeARReserveInvoice, closeSalesReturn, getSalesReturnRequestDocument, getSalesCreditMemoDocument, getARDownPaymentRequestDocument, getARDownPaymentInvoiceDocument } from "@/api+/sap/sales/salesService";
import { resolveUserNames } from "@/lib/sap/helpers/userNameCache";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { GenericModal } from "@/modals/GenericModal";
import { List } from "lucide-react";
import { DocumentType } from "@/types/master/DocumentType";
import { useUDFStore } from "@/stores/useUDFStore";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDocNavParams } from "@/lib/docNavParams";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useBranchStore } from "@/stores/useBranchStore";
import { hydrateLineAllocations } from "@/lib/sap/helpers/hydrateLineAllocations";
import { hydrateLineOnHand } from "@/lib/sap/helpers/onHandHelper";
import { resolveDocAuthStatus, resolveDocWpApprStatus } from "@/lib/approval/approvalHeaderBadge";
import { redirectIfWpGeneratedDraft, withResolvedPostedDocument } from "@/lib/draftNavigation";
import { findDraftByNumber } from "@/api+/sap/draft/draftService";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { getBusinessPartnerFull, getWithholdingTaxCodes } from "@/api+/sap/master-data/withholdingTax/withholdingTaxService";
import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { UicFieldSlot, UicFieldGrid, UicEditModeExtraFields } from "@/components/ui-customization/UicFieldSlot";
import { Controller } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { toDateInputValue, toTimeInputValue, isUdfFieldAllowed } from "@/components/shared/UDFSheet";
import { UIC_SALES_HEADER_DEFAULT_ORDER } from "@/lib/config/uiCustomization/salesFieldMap";
import { useDefaultSeries } from "@/hooks/useDefaultSeries";
import { useSeriesName } from "@/hooks/useSeriesName";
import { resolveSeriesObjectCode } from "@/lib/sap/helpers/seriesObjectCode";

const statusMap: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
};

const FATHER_TYPE_MAP: Record<string, string> = {
  P: "cPayments_sum",
  D: "cDelivery_sum",
};

const mapFatherType = (raw: string): string => FATHER_TYPE_MAP[raw.trim().toUpperCase()] || raw;


export function DocumentHeader() {
  const {
    register,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useFormContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [businessPartners, setBusinessPartners] = useState<BusinessPartner[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { customer, setCustomer, loadFromDocument, clearLines, reset, setDocDate, setDocDueDate, setTaxDate, currency, setCurrency, setComments, setSeriesError } = useSalesDocument();
  const watchedStatus = watch("DocStatus") || "bost_Open";
  const docEntry = watch("DocEntry");
  const config = useSalesDocConfig();
  const [searchValue, setSearchValue] = useState("");
  const [docListModalOpen, setDocListModalOpen] = useState(false);
  const [documentsList, setDocumentsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [listSearch, setListSearch] = useState("");
  const PAGE_SIZE = 20;

  const isLoadedDocument = !!docEntry && Number(docEntry) > 0;
  const isHeaderDisabled = isLoadedDocument && watchedStatus === "bost_Close";
  // AR Invoice/Credit Memo are locked to a Comments/Attachments-only update once posted
  // (PostedDocumentUpdateDto on the backend - the Customer can never actually be changed
  // on an existing one of these), so disable the picker once the document is loaded.
  const isBpSelectionLocked =
    isLoadedDocument &&
    (config.type === DocumentType.ARInvoice || config.type === DocumentType.CreditMemo);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const seriesResult = useDefaultSeries(resolveSeriesObjectCode(config.type), { skip: isLoadedDocument });
  const loadedSeriesName = useSeriesName(resolveSeriesObjectCode(config.type), watch("Series"), { skip: !isLoadedDocument });
  useEffect(() => {
    setSeriesError(isLoadedDocument ? null : seriesResult.error);
  }, [isLoadedDocument, seriesResult.error, setSeriesError]);
  useEffect(() => {
    if (!isLoadedDocument && seriesResult.series != null) {
      setValue("Series", seriesResult.series);
    }
  }, [isLoadedDocument, seriesResult.series, setValue]);

  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled, SHandleWT, systemCurrency, loaded: approvalSettingsLoaded } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  useEffect(() => {
    if (!systemCurrency || customer || isLoadedDocument) return;
    setCurrency(systemCurrency as any);
  }, [systemCurrency]);

  const watchedDocDate = watch("DocDate");
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const setBpWTaxInfo = useWithholdingTaxStore((s) => s.setBpInfo);
  const clearWTaxRows = useWithholdingTaxStore((s) => s.clearRows);
  const recalculateWTaxForPostingDateChange = useWithholdingTaxStore((s) => s.recalculateForPostingDateChange);
  const wtaxRows = useWithholdingTaxStore((s) => s.rows);
  const isWTaxUiEnabled =
    approvalSettingsLoaded && SHandleWT !== "tNO" && bpSubjectToWithholdingTax === "boYES";

  const watchedCardCode = watch("CardCode");
  const wtaxBpCardCodeRef = React.useRef("");

  useEffect(() => {
    const cardCode = String(watchedCardCode || "");
    if (!cardCode) return;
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
  }, [watchedCardCode, setBpWTaxInfo]);

  useEffect(() => {
    if (isWTaxUiEnabled && watchedDocDate && wtaxRows.length > 0) {
      recalculateWTaxForPostingDateChange(watchedDocDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedDocDate]);

  useEffect(() => {
    if (multiBranchEnabled && !isLoadedDocument && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [multiBranchEnabled, isLoadedDocument, watchedBranch, sessionDefaultBranch, setValue]);

  const closeDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.Quotation: return closeQuotation(entry);
      case DocumentType.Order: return closeSalesOrder(entry);
      case DocumentType.Delivery: return closeDeliveryNote(entry);
      case DocumentType.ARInvoice:
        // ARReserveInvoice shares ARInvoice's numeric value (13) and so can never be
        // reached as its own case label - branch on the route instead, so closing a
        // Reserve Invoice checks its own CloseDocument right, not A/R Invoice's.
        return pathname?.toLowerCase().includes("reserve-invoice")
          ? closeARReserveInvoice(entry)
          : closeARInvoice(entry);
      case DocumentType.SalesReturn: return closeSalesReturn(entry);
      default: return Promise.reject(new Error("Close is not supported for this document type"));
    }
  };

  const { allowedActions } = useDocumentRights(config.type);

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
      toast.error(error?.response?.data?.error || error?.response?.data?.message || "Failed to close document");
    } finally {
      setIsClosing(false);
      setCloseModalOpen(false);
    }
  };
const headerUdfDefinitions = useUDFStore((state) => state.definitions[config.type]) || [];
const knownUdfKeys = new Set(headerUdfDefinitions.map((udf: any) => `U_${udf.Name}`));

const fieldAccess = useSalesDocument(
  (state) => state.fieldAccess
);

const hasFieldAccess = (fieldName: string) =>
  fieldAccess.includes(fieldName);
  const { isFieldVisible: isUicVisible, hasFieldPosition, getFieldZone, getFieldCaption: getUicCaption, isFieldMandatory: isUicMandatory, hasLayout } = useUicConfig();
  const { enabled: uicEditing, fields: uicEditFields } = useUicEditContext();
  const customLayout = uicEditing || hasLayout;
  const cardInGrid = hasLayout && !uicEditing;
  const canChangeStatus = isLoadedDocument && !isClosing && watchedStatus === "bost_Open";
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const docNav = useDocNavParams();

  const autoCreatedRef = React.useRef(false);
  const lastAutoNavKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const draftParam = (docNav.draft ?? searchParams.get("draft")) === "1";

    const docEntryParam = docNav.docEntry ?? searchParams.get("docEntry") ?? "";
    const draftEntryParam = docNav.draftEntry ?? searchParams.get("draftEntry") ?? "";

    if (!docEntryParam && !(draftParam && draftEntryParam)) return;

    const navKey = `${draftParam ? "draft" : "doc"}:${draftParam ? draftEntryParam : docEntryParam}`;
    if (lastAutoNavKeyRef.current === navKey) return;
    lastAutoNavKeyRef.current = navKey;

    setSearchValue(docEntryParam);
    fetchDocument(docEntryParam, { isDraft: draftParam, byEntry: true }, Number(draftEntryParam));
  }, [docNav.docEntry, docNav.draftEntry, docNav.draft, searchParams]);

  useEffect(() => {
    if (!watchedStatus && !isLoadedDocument) {
      setValue("DocStatus", "bost_Open");
    }
  }, [watchedStatus, isLoadedDocument, setValue]);

  useEffect(() => {
    if (customer) {
      setValue("CardCode", customer.CardCode);
      setValue("CardName", customer.CardName);
    }
  }, [customer, setValue]);

  const docNum = watch("DocNum");
  useEffect(() => {
    if (docNum) {
      setSearchValue(docNum.toString());
    }
  }, [docNum]);

  const getResourceName = (type: number) => {
    switch (type) {
      case DocumentType.Quotation: return "Quotations";
      case DocumentType.Order: return "Orders";
      case DocumentType.Delivery: return "DeliveryNotes";
      case DocumentType.ARInvoice: return "Invoices";
      case DocumentType.SalesReturn: return "Returns";
      case DocumentType.SalesReturnRequest: return "ReturnRequest";
      case DocumentType.ARDownPaymentRequest: return "DownPayments";
      case DocumentType.ARDownPaymentInvoice: return "DownPayments";
      case DocumentType.ARCreditMemo: return "CreditNotes";
      default: return "";
    }
  };

  const searchRequestIdRef = useRef(0);
  const fetchDocumentRequestIdRef = useRef(0);

  const fetchDocumentsList = useCallback(async (isLoadMore = false, searchText?: string) => {
    const resourceName = getResourceName(config.type);
    if (!resourceName) {
      console.error("Resource name not found for docType:", config.type);
      return;
    }

    const requestId = ++searchRequestIdRef.current;
    const currentSkip = isLoadMore ? skip + PAGE_SIZE : 0;

    setIsLoadingList(true);
    try {
      const currentCardCode = watch("CardCode");
      const data = await getDocumentsList(resourceName, currentSkip, PAGE_SIZE, searchText, undefined, currentCardCode || undefined);

      if (requestId !== searchRequestIdRef.current) return;

      const mapped = (data || []).map((d: any) => ({
        ...d,
        DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
        RequiredDate: d.RequriedDate ?? d.RequiredDate ?? d.DocDueDate,
      }));
      const newDocs = await resolveUserNames(mapped);

      if (requestId !== searchRequestIdRef.current) return;

      if (isLoadMore) {
        setDocumentsList(prev => [...prev, ...newDocs]);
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
  }, [config.type, skip, PAGE_SIZE, watch]);

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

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
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [fetchDocumentsList]);

  useEffect(() => {
    if (!docListModalOpen) {
      setDocumentsList([]); 
    }
  }, [docListModalOpen]);


  const handleSelectBP = (bp: BusinessPartner) => {
    setCustomer(bp);
    setValue("listNum", bp.PriceListNum);

    if (bp.Currency) {
      setCurrency((bp.Currency === "##" ? systemCurrency || "USD" : bp.Currency) as any);
    }

    if (config.type === DocumentType.ARInvoice) {
      setValue("FatherType", bp.FatherType ? mapFatherType(bp.FatherType) : "", { shouldDirty: true });
      setValue("FatherCard", bp.FatherCard || "", { shouldDirty: true });
    }

    setModalOpen(false);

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

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);

  const fetchDocument = async (
  docNum: string,
  opts?: { isDraft?: boolean; byEntry?: boolean },
  draftEntry?: number
) => {
  let documentData;
  let resolvedAsDraft = Boolean(opts?.isDraft);

  const requestId = ++fetchDocumentRequestIdRef.current;

  clearLines();
  useSalesDocument.getState().setLoadedDraftData(null);
  setIsLoading(true);

  try {
    if (opts?.isDraft && draftEntry) {
      documentData = await getDraftDocument(draftEntry);
    } else {
      const docNumInt = parseInt(docNum);

      if (isNaN(docNumInt)) {
        toast.error("Invalid Document Number entered.");
        return;
      }

      // DocEntry and DocNum are independent SAP series - a manual search, the document
      // list picker, or the prev/next navigation arrows all give the user-facing DocNum,
      // so those must resolve by DocNum only (byEntry: false). Only the URL-param
      // auto-load on mount (after a Save redirect, which hands back a real DocEntry)
      // defaults to byEntry: true.
      const byEntry = opts?.byEntry ?? false;

      switch (config.type) {
        case DocumentType.Quotation:
          documentData = await getQuotationDocument(docNumInt, byEntry);
          break;

        case DocumentType.Order:
          documentData = await getSalesOrderDocument(docNumInt, byEntry);
          break;

        case DocumentType.Delivery:
          documentData = await getSalesDeliveryDocument(docNumInt, byEntry);
          break;

        case DocumentType.ARInvoice:
          documentData = await getARInvoiceDocument(docNumInt, byEntry);
          break;

        case DocumentType.SalesReturn:
          documentData = await getSalesReturnDocument(docNumInt, byEntry);
          break;

        case DocumentType.SalesReturnRequest:
          documentData = await getSalesReturnRequestDocument(docNumInt, byEntry);
          break;

        case DocumentType.ARDownPaymentRequest:
          documentData = await getARDownPaymentRequestDocument(docNumInt, byEntry);
          break;

        case DocumentType.ARDownPaymentInvoice:
          documentData = await getARDownPaymentInvoiceDocument(docNumInt, byEntry);
          break;

        case DocumentType.ARCreditMemo:
          documentData = await getSalesCreditMemoDocument(docNumInt, byEntry);
          break;

        default:
          toast.error("Document type is not supported.");
          return;
      }

      if (!documentData?.DocEntry) {
        const draftMatch = await findDraftByNumber(docNumInt, config.type);
        if (draftMatch?.DocEntry) {
          documentData = draftMatch;
          resolvedAsDraft = true;
        }
      }
    }

    if (requestId !== fetchDocumentRequestIdRef.current) return;

    if (!documentData?.DocEntry) {
      toast.info(
        opts?.isDraft
          ? `Draft document ${draftEntry} not found.`
          : `Document number ${docNum} not found.`
      );
    } else {
      fetchUdfDefinitions(config.type, true);
      loadFromDocument(documentData, config.type);

      // Pull batch/serial allocations from SAP (Service Layer GET omits them) so
      // re-opening a saved document shows the previously-selected batches/serials.
      if (!resolvedAsDraft && Number(documentData.DocEntry) > 0) {
        void hydrateLineAllocations(
          config.type,
          Number(documentData.DocEntry),
          useSalesDocument.getState().lines,
          (patch) => {
            useSalesDocument.setState((s) => ({
              lines: s.lines.map((line, idx) => {
                const key = (line as any).LineNum ?? idx;
                return patch.has(key) ? { ...line, ...patch.get(key) } : line;
              }),
            }));
          }
        );
      }

      // SAP's document GET never carries current warehouse stock on a line - re-run the
      // same On Hand lookup the item picker does, so a reloaded document doesn't show
      // "Qty In Whs" as blank/0 for every line.
      void hydrateLineOnHand(useSalesDocument.getState().lines, (patch) => {
        useSalesDocument.setState((s) => ({
          lines: s.lines.map((line, idx) =>
            patch.has(idx) ? { ...line, ...patch.get(idx) } : line
          ),
        }));
      });

      const resolvedDocument =
        opts?.isDraft || resolvedAsDraft
          ? await withResolvedPostedDocument(documentData as Record<string, unknown>, Number(documentData.DocEntry))
          : (documentData as Record<string, unknown>);

      setValue("DocDate", String(resolvedDocument.DocDate || "").split("T")[0]);
      setValue("DocDueDate", String(resolvedDocument.DocDueDate || "").split("T")[0]);
      setValue("CardCode", resolvedDocument.CardCode);
      setValue("CardName", resolvedDocument.CardName);
      setValue("DocStatus", resolvedDocument.DocumentStatus);
      setValue("Address2", resolvedDocument.Address2);
      setValue("Address", resolvedDocument.Address);
      setValue("DocEntry", resolvedDocument.DocEntry);
      setValue("DocNum", resolvedDocument.DocNum);
      setValue("Series", (resolvedDocument as any).Series);
      setValue("NumAtCard", (resolvedDocument as any).NumAtCard || "");
      setValue("Comments", resolvedDocument.Comments);
      setComments(String(resolvedDocument.Comments || ""));
      setValue("JournalMemo", String((resolvedDocument as any).JournalMemo || ""));
      setValue("BPL_IDAssignedToInvoice", resolvedDocument.BPL_IDAssignedToInvoice ?? resolvedDocument.BPLId);
      const resolvedAuth = resolveDocAuthStatus(resolvedDocument);
      setValue("AuthorizationStatus", resolvedAuth);
      setValue("U_WP_ApprEngine", (resolvedDocument as any).U_WP_ApprEngine || "");
      setValue("U_WP_ApprStatus", resolveDocWpApprStatus(resolvedDocument, resolvedAuth));

      if (config.type === DocumentType.ARInvoice) {
        setValue("FatherType", (resolvedDocument as any).FatherType || "");
        setValue("FatherCard", (resolvedDocument as any).FatherCard || "");
      }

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
                useSalesDocument.getState().lines,
                (resolvedDocument as any).DocCurrency
              );
            }
          })
          .catch((error) => {
            console.error("Could not load withholding tax details for the document", error);
          });
      }

      if (resolvedAsDraft) {
        useSalesDocument.getState().setLoadedDraftData(resolvedDocument);
      }

      if (
        (opts?.isDraft || resolvedAsDraft) &&
        redirectIfWpGeneratedDraft(router, pathname, config.type, resolvedDocument)
      ) {
        return;
      }
      toast.success(`Document #${documentData.DocNum} loaded successfully.`);
    }
  } catch (error: any) {
    if (requestId === fetchDocumentRequestIdRef.current) {
      if (error.response?.status === 404) {
        toast.info("Document not found.");
      } else {
        toast.error(
          error.message || "An error occurred while fetching the document."
        );
      }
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

  const handleManualSearch = () => {
    const val = searchInputRef.current?.value || searchValue;
    fetchDocument(val);
  };


  const getDateLabel = (type: number) => {
    switch (type) {
      case DocumentType.Order:
        return 'Delivery Date';
      case DocumentType.Quotation:
        return 'Valid Until';
      case DocumentType.ARInvoice:
        return 'Due Date';
      case DocumentType.Delivery:
        return 'Delivery Date';
      case DocumentType.SalesReturn:
        return 'Due Date';
      default:
        return 'Date';
    }
  };


  return (
    <div className="flex flex-col gap-1">
      <div className={`flex items-center gap-4 ${cardInGrid ? "justify-end" : "justify-between"}`}>
        {!cardInGrid && hasFieldAccess("CardCode") && isUicVisible("CardCode") &&
          getFieldSettings(config.type, "headerFieds", "CardCode").visible !== false && (
          <div className="flex items-center gap-2">
            <AppLabel className="w-28 shrink-0">Customer</AppLabel>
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
                disabled={isHeaderDisabled || isBpSelectionLocked || !getFieldSettings(config.type, "headerFieds", "CardCode").enable}
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
          </div>
        )}
        <div className="ml-auto flex max-w-full items-center justify-end gap-1">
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

      <UicFieldGrid className="contents">
        {cardInGrid && hasFieldAccess("CardCode") && isUicVisible("CardCode") &&
  getFieldSettings(config.type, "headerFieds", "CardCode").visible !== false && (
          <UicFieldSlot fieldKey="CardCode" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.CardCode}>
          <div className="flex items-center gap-2">
            <AppLabel className="w-28 shrink-0">
              {getUicCaption("CardCode", "Customer")}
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
                disabled={isHeaderDisabled || isBpSelectionLocked || !getFieldSettings(config.type, "headerFieds", "CardCode").enable}
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
          </div>
          </UicFieldSlot>
        )}

        <div className={customLayout ? "contents" : "flex flex-col lg:flex-row justify-between gap-4"}>
          <div className={customLayout ? "contents" : "flex flex-col gap-1 w-full lg:w-1/2"}>
          {hasFieldAccess("CardName") && isUicVisible("CardName") &&
  getFieldSettings(config.type, "headerFieds", "CardName").visible !== false && (
            <UicFieldSlot fieldKey="CardName" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.CardName}>
            <div className="flex items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("CardName", "Name")}
                {isUicMandatory("CardName") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input
                type="text"
                {...register("CardName")}
                className="h-7 w-48"
                placeholder="Card Name"
                disabled
              />
            </div>
            </UicFieldSlot>
          )}

          {hasFieldAccess("NumAtCard") && isUicVisible("NumAtCard") &&
  getFieldSettings(config.type, "headerFieds", "NumAtCard").visible !== false && (
            <UicFieldSlot fieldKey="NumAtCard" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.NumAtCard}>
            <div className="flex items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("NumAtCard", "Customer Ref. No.")}
                {isUicMandatory("NumAtCard") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input type="text" {...register("NumAtCard")} className="h-7 w-48" disabled={isHeaderDisabled || !getFieldSettings(config.type, "headerFieds", "NumAtCard").enable} />
            </div>
            </UicFieldSlot>
          )}

          {hasFieldAccess("DocCurrency") && isUicVisible("DocCurrency") &&
  getFieldSettings(config.type, "headerFieds", "DocCurrency").visible !== false && (
            <UicFieldSlot fieldKey="DocCurrency" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocCurrency}>
            <div className="flex items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("DocCurrency", "Currency")}
              </AppLabel>
              <Input type="text" value={currency || ""} className="h-7 w-48" disabled readOnly />
            </div>
            </UicFieldSlot>
          )}

          {multiBranchEnabled && hasFieldAccess("BPLid") && isUicVisible("BPLid") &&(
            <UicFieldSlot fieldKey="BPLid" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.BPLid}>
            <div className="flex items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("BPLid", "Branch")}
                {isUicMandatory("BPLid") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Select
                value={watchedBranch ? String(watchedBranch) : ""}
                onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
                disabled={isHeaderDisabled || !getFieldSettings(config.type, "headerFieds", "BPLId").enable}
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
            </UicFieldSlot>
          )}
          </div>
          <div className={customLayout ? "contents" : "flex flex-col gap-1 w-full lg:w-1/2"}>

          {hasFieldAccess("Series") && isUicVisible("Series") &&
  getFieldSettings(config.type, "headerFieds", "Series").visible !== false && (
            <UicFieldSlot fieldKey="Series" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.Series}>
            <div className="flex justify-end items-center w-full gap-2">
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

          {hasFieldAccess("DocStatus") && isUicVisible("DocStatus") &&
  getFieldSettings(config.type, "headerFieds", "DocStatus").visible !== false && (
            <UicFieldSlot fieldKey="DocStatus" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocStatus}>
            <div className="flex justify-end items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("DocStatus", "Status")}
                {isUicMandatory("DocStatus") && <span className="text-rose-500 ml-0.5">*</span>}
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
                disabled={!canChangeStatus || !getFieldSettings(config.type, "headerFieds", "DocStatus").enable}
              >
                <SelectTrigger className="w-48 data-[size=default]:h-7" data-fms-field="DocStatus">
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
            </UicFieldSlot>
          )}

          {hasFieldAccess("DocDate") && isUicVisible("DocDate") &&
  getFieldSettings(config.type, "headerFieds", "DocDate").visible !== false && (
            <UicFieldSlot fieldKey="DocDate" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocDate}>
            <div className="flex justify-end items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("DocDate", "Posting Date")}
                {isUicMandatory("DocDate") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input type="date" {...register("DocDate")} className="h-7 w-48" disabled={isHeaderDisabled || !getFieldSettings(config.type, "headerFieds", "DocDate").enable} onChange={(e) => {
                register("DocDate").onChange(e);
                setDocDate(e.target.value);
              }} />
            </div>
            </UicFieldSlot>
          )}

          {hasFieldAccess("DocDueDate") && isUicVisible("DocDueDate") &&
  getFieldSettings(config.type, "headerFieds", "DocDueDate").visible !== false && (
            <UicFieldSlot fieldKey="DocDueDate" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocDueDate}>
            <div className="flex justify-end items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("DocDueDate", getDateLabel(config.type))}
                {isUicMandatory("DocDueDate") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input type="date" {...register("DocDueDate")} className="h-7 w-48" disabled={isHeaderDisabled || !getFieldSettings(config.type, "headerFieds", "DocDueDate").enable} onChange={(e) => {
                register("DocDueDate").onChange(e);
                setDocDueDate(e.target.value);
              }} />
            </div>
            </UicFieldSlot>
          )}

          {hasFieldAccess("TaxDate") && isUicVisible("TaxDate") &&
  getFieldSettings(config.type, "headerFieds", "TaxDate").visible !== false && (
            <UicFieldSlot fieldKey="TaxDate" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TaxDate}>
            <div className="flex justify-end items-center w-full gap-2">
              <AppLabel className="w-28 shrink-0">
                {getUicCaption("TaxDate", "Document Date")}
                {isUicMandatory("TaxDate") && <span className="text-rose-500 ml-0.5">*</span>}
              </AppLabel>
              <Input type="date" {...register("TaxDate")} className="h-7 w-48" disabled={isHeaderDisabled || !getFieldSettings(config.type, "headerFieds", "TaxDate").enable} onChange={(e) => {
                register("TaxDate").onChange(e);
                setTaxDate(e.target.value);
              }} />
            </div>
            </UicFieldSlot>
          )}
          </div>
        </div>

        {/* Render UDF fields - a UDF only renders once explicitly placed on the layout
            via "Add to Header" (unlike standard catalog fields, which always render).
            The zone check keeps a field placed via "Add to Footer" (DocumentFooter.tsx)
            from also rendering here. */}
        {headerUdfDefinitions.map((udf: any) => {
          const fieldKey = `U_${udf.Name}`;
          const isPlaced = uicEditing
            ? !!uicEditFields[fieldKey] && uicEditFields[fieldKey].zone === "Header"
            : hasFieldPosition(fieldKey) && getFieldZone(fieldKey) === "Header";
          if (!isPlaced || !isUdfFieldAllowed(fieldKey, fieldAccess) || !isUicVisible(fieldKey)) return null;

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
                    <SelectTrigger className="w-48 data-[size=default]:h-7">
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
              <div className="flex items-center w-full gap-2">
                {label}
                {control_}
              </div>
            </UicFieldSlot>
          );
        })}

        {customLayout && <UicEditModeExtraFields knownUdfKeys={knownUdfKeys} zone="Header" />}
        </UicFieldGrid>
        <BusinessPartnerSelectorDialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSelect={(bp) => {
            handleSelectBP(bp);
            setModalOpen(false);
          }}
          cardType="C"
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
        <GenericModal
          title={`Select ${getResourceName(config.type).replace(/([A-Z])/g, ' $1').trim()}`}
          open={docListModalOpen}
          onClose={() => setDocListModalOpen(false)}
          onSelect={(val) => {
            fetchDocument(val.toString());
            setDocListModalOpen(false);
          }}
          data={documentsList}
          getSelectValue={(item) => item.DocNum}
          columns={[
            { key: "DocNum", label: "Doc Num" },
            { key: "CardCode", label: "Customer Code" },
            { key: "CardName", label: "Customer Name" },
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
      </div>
  );
}
