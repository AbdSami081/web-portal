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
import type { FieldCatalogEntry } from "@/types/fieldCatalog.type";


export const SALES_HEADER_FIELDS: FieldCatalogEntry[] = [
  { key: "CardCode", title: "Customer Code" },
  { key: "CardName", title: "Customer Name" },
  { key: "DocNum", title: "Document Number" },
  { key: "BPLid", title: "Branch" },
  { key: "DocStatus", title: "Status" },
  { key: "DocDate", title: "Posting Date" },
  { key: "DocDueDate", title: "Due Date" },
  { key: "TaxDate", title: "Tax Date" },
  { key: "BranchRegNo", title: "Branch Reg. No." },
];
import { getDocumentsList, getQuotationDocument, getSalesDeliveryDocument, getSalesOrderDocument, getARInvoiceDocument, getSalesReturnDocument, getDraftDocument, closeQuotation, closeSalesOrder, closeDeliveryNote, closeARInvoice, closeSalesReturn, getSalesReturnRequestDocument, getSalesCreditMemoDocument, getARDownPaymentRequestDocument, getARDownPaymentInvoiceDocument } from "@/api+/sap/sales/salesService";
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
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { mapSalesDocumentToTabFields } from "@/lib/sap/helpers/salesDocumentTabFields";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { getBusinessPartnerFull, getWithholdingTaxCodes } from "@/api+/sap/master-data/withholdingTax/withholdingTaxService";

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
    formState: { errors },
  } = useFormContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [businessPartners, setBusinessPartners] = useState<BusinessPartner[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { customer, setCustomer, loadFromDocument, clearLines, reset, setDocDate, setDocDueDate, setTaxDate, setCurrency, setComments, setBranchRegNo } = useSalesDocument();
  const fieldAccess = useSalesDocument((state) => state.fieldAccess);
  const watchedStatus = watch("DocStatus") || "bost_Open";
  const docEntry = watch("DocEntry");
  const config = useSalesDocConfig();
  const getHeaderFieldSettings = (fieldName: string) =>
    getFieldSettings(config.type, "headerFieds", fieldName);
  const isHeaderFieldVisible = (fieldName: string) =>
    fieldAccess.includes(fieldName) && getHeaderFieldSettings(fieldName).visible !== false;
  const isHeaderFieldEnabled = (fieldName: string) =>
    getHeaderFieldSettings(fieldName).enable !== false;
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

  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { SHandleWT, loaded: approvalSettingsLoaded } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  const watchedDocDate = watch("DocDate");
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const setBpWTaxInfo = useWithholdingTaxStore((s) => s.setBpInfo);
  const clearWTaxRows = useWithholdingTaxStore((s) => s.clearRows);
  const recalculateWTaxForPostingDateChange = useWithholdingTaxStore((s) => s.recalculateForPostingDateChange);
  const wtaxRows = useWithholdingTaxStore((s) => s.rows);
  const isWTaxUiEnabled =
    approvalSettingsLoaded && SHandleWT !== "tNO" && bpSubjectToWithholdingTax === "boYES";

  useEffect(() => {
    if (isWTaxUiEnabled && watchedDocDate && wtaxRows.length > 0) {
      recalculateWTaxForPostingDateChange(watchedDocDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedDocDate]);

  useEffect(() => {
    if (!isLoadedDocument && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [isLoadedDocument, watchedBranch, sessionDefaultBranch, setValue]);

  const closeDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.Quotation: return closeQuotation(entry);
      case DocumentType.Order: return closeSalesOrder(entry);
      case DocumentType.Delivery: return closeDeliveryNote(entry);
      case DocumentType.ARInvoice: return closeARInvoice(entry);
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
    fetchDocument(docEntryParam, { isDraft: draftParam }, Number(draftEntryParam));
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
      const data = await getDocumentsList(resourceName, currentSkip, PAGE_SIZE, searchText);

      if (requestId !== searchRequestIdRef.current) return;

      const newDocs = (data || []).map((d: any) => ({
        ...d,
        DocumentStatus: d.DocumentStatus?.replace("bost_", "") || d.DocumentStatus,
      }));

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
        toast.error("Failed to fetch documents list.");
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsLoadingList(false);
      }
    }
  }, [config.type, skip, PAGE_SIZE]);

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
    const previousCardCode = watch("CardCode");
    setCustomer(bp);
    setValue("listNum", bp.PriceListNum);

    if (previousCardCode !== bp.CardCode) {
      setValue("ShipToCode", "", { shouldDirty: true });
      setValue("ShipToAddress", "", { shouldDirty: true });
      setValue("AddressExtension", undefined, { shouldDirty: true });
    }

    if (bp.Currency) {
      setCurrency(bp.Currency as any);
    }

    if (config.type === DocumentType.ARInvoice) {
      setValue("FatherType", bp.FatherType ? mapFatherType(bp.FatherType) : "", { shouldDirty: true });
      setValue("FatherCard", bp.FatherCard || "", { shouldDirty: true });
    }

    setModalOpen(false);

    // Any existing WTax rows belonged to the previous BP - clear them immediately.
    // Don't pre-clear bpSubjectToWithholdingTax/allowed codes here though: that would
    // hide the footer/menu for a moment even when the newly selected BP also turns out
    // to be WTax-liable, causing a visible hide-then-show flicker. Just overwrite once
    // the fetch resolves.
    clearWTaxRows();
    getBusinessPartnerFull(bp.CardCode).then((full) => {
      setBpWTaxInfo(
        full?.SubjectToWithholdingTax,
        (full?.BPWithholdingTaxCollection || []).map((c) => c.WTCode)
      );
    });
  };

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);

  const fetchDocument = async (

  docNum: string,
  opts?: { isDraft?: boolean },
  draftEntry?: number
) => {
  let documentData;
  let resolvedAsDraft = Boolean(opts?.isDraft);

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

      switch (config.type) {
        case DocumentType.Quotation:
          documentData = await getQuotationDocument(docNumInt);
          break;

        case DocumentType.Order:
          documentData = await getSalesOrderDocument(docNumInt);
          break;

        case DocumentType.Delivery:
          documentData = await getSalesDeliveryDocument(docNumInt);
          break;

        case DocumentType.ARInvoice:
          documentData = await getARInvoiceDocument(docNumInt);
          break;

        case DocumentType.SalesReturn:
          documentData = await getSalesReturnDocument(docNumInt);
          break;

        case DocumentType.SalesReturnRequest:
          documentData = await getSalesReturnRequestDocument(docNumInt);
          break;

        case DocumentType.ARDownPaymentRequest:
          documentData = await getARDownPaymentRequestDocument(docNumInt);
          break;

        case DocumentType.ARDownPaymentInvoice:
          documentData = await getARDownPaymentInvoiceDocument(docNumInt);
          break;

        case DocumentType.ARCreditMemo:
          documentData = await getSalesCreditMemoDocument(docNumInt);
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

    if (!documentData?.DocEntry) {
      toast.info(
        opts?.isDraft
          ? `Draft document ${draftEntry} not found.`
          : `Document number ${docNum} not found.`
      );
    } else {
      const resolvedDocument =
        opts?.isDraft || resolvedAsDraft
          ? await withResolvedPostedDocument(
              documentData as Record<string, unknown>,
              Number(documentData.DocEntry),
            )
          : (documentData as Record<string, unknown>);

      fetchUdfDefinitions(config.type, true);
      loadFromDocument(documentData, config.type);

      void hydrateLineOnHand(useSalesDocument.getState().lines, (patch) => {
        useSalesDocument.setState((s) => ({
          lines: s.lines.map((line, idx) => patch.has(idx) ? { ...line, ...patch.get(idx) } : line),
        }));
      });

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

      setValue("DocDate", documentData.DocDate?.split("T")[0]);
      setValue("DocDueDate", documentData.DocDueDate?.split("T")[0]);
      setValue("TaxDate", documentData.TaxDate?.split("T")[0]);
      setValue("CardCode", documentData.CardCode);
      setValue("CardName", documentData.CardName);
      setValue("DocStatus", documentData.DocumentStatus);
      setValue("Address2", documentData.Address2);
      setValue("Address", documentData.Address);
      setValue("DocEntry", documentData.DocEntry);
      setValue("DocNum", documentData.DocNum);
      setValue("DocumentReferences", documentData.DocumentReferences ?? []);
      setValue("BranchRegNo", documentData.BranchRegNo ?? "");
      setValue("Comments", documentData.Comments);
      setComments(documentData.Comments || "");
      setValue("BPL_IDAssignedToInvoice", documentData.BPL_IDAssignedToInvoice ?? documentData.BPLId);
      setValue("AuthorizationStatus", resolveDocAuthStatus(documentData));
      setValue("U_WP_ApprEngine", (resolvedDocument as any).U_WP_ApprEngine || "");
      setValue("U_WP_ApprStatus", resolveDocWpApprStatus(resolvedDocument, resolveDocAuthStatus(resolvedDocument)));

      const cardCodeForWTax = String(resolvedDocument.CardCode || "");
      if (cardCodeForWTax) {
        getBusinessPartnerFull(cardCodeForWTax).then(async (full) => {
          setBpWTaxInfo(full?.SubjectToWithholdingTax, (full?.BPWithholdingTaxCollection || []).map((row) => row.WTCode));
          const savedRows = (resolvedDocument as any).WithholdingTaxDataCollection as
            { WTCode: string; TaxableAmount: number; WTAmount: number }[] | undefined;
          if (savedRows?.length) {
            const codes = Array.from(new Set(savedRows.map((row) => row.WTCode)));
            const definitions = await getWithholdingTaxCodes(codes);
            const byCode = Object.fromEntries(definitions.map((definition) => [definition.WTCode, definition]));
            useWithholdingTaxStore.getState().hydrateFromSaved(
              savedRows,
              byCode,
              String(resolvedDocument.DocDate || "").split("T")[0],
              useSalesDocument.getState().lines,
            );
          }
        });
      }

      if (config.type === DocumentType.ARInvoice) {
        setValue("FatherType", (documentData as any).FatherType || "");
        setValue("FatherCard", (documentData as any).FatherCard || "");

        const tabFields = mapSalesDocumentToTabFields(documentData);
        Object.entries(tabFields).forEach(([field, value]) => setValue(field, value));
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
    if (error.response?.status === 404) {
      toast.info("Document not found.");
    } else {
      toast.error(
        error.message || "An error occurred while fetching the document."
      );
    }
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
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        {isHeaderFieldVisible("CardCode") && (
          <div className="flex items-center gap-3">
            <AppLabel className="w-28 shrink-0">Customer</AppLabel>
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
                onClick={() => {
                  setModalOpen(true);
                }}
                disabled={isHeaderDisabled || isBpSelectionLocked || !isHeaderFieldEnabled("CardCode")}
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
          </div>
        )}

        {isHeaderFieldVisible("DocNum") && <div className="flex items-center gap-2">
          <Input
            ref={searchInputRef}
            type="text"
            placeholder="Search document..."
            className="h-8 w-38"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            disabled={!isHeaderFieldEnabled("DocNum")}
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
            disabled={!isHeaderFieldEnabled("DocNum")}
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
            disabled={!isHeaderFieldEnabled("DocNum")}
            title="List documents (Ctrl+F)"
          >
            {isLoadingList ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <List className="h-5 w-5" />
            )}
          </Button>
        </div>}
      </div>

      <div className="flex flex-col lg:flex-row justify-between gap-4">
        <div className="flex flex-col gap-2 w-full lg:w-1/2">
          {isHeaderFieldVisible("CardName") && (
            <div className="flex items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0">Name</AppLabel>
              <Input
                type="text"
                {...register("CardName")}
                className="h-8 w-48"
                placeholder="Card Name"
                disabled
              />
            </div>
          )}

          {isHeaderFieldVisible("BPLid") && (
            <div className="flex items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0">Branch</AppLabel>
              <Select
                value={watchedBranch ? String(watchedBranch) : ""}
                onValueChange={(val) => setValue("BPL_IDAssignedToInvoice", Number(val))}
                disabled={isHeaderDisabled || !isHeaderFieldEnabled("BPLid")}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>

                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Select Branch</SelectLabel>
                    {assignedBranches.map((b) => (
                      <SelectItem
                        key={b.BPLID}
                        value={String(b.BPLID)}
                        disabled={["tyes", "yes", "true", "y", "1"].includes(String(b.Disabled).trim().toLowerCase())}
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
        </div>

        <div className="flex flex-col gap-2 w-full lg:w-1/2">
          {isHeaderFieldVisible("DocStatus") && (
            <div className="flex justify-end items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0 text-right">Status</AppLabel>
              <Select
                value={watchedStatus}
                onValueChange={(val) => {
                  if (val === "bost_Close") {
                    // Ask for confirmation first - DocStatus only flips to Closed on Yes.
                    setCloseModalOpen(true);
                  } else {
                    setValue("DocStatus", val);
                  }
                }}
                disabled={!canChangeStatus || !isHeaderFieldEnabled("DocStatus")}
              >
                <SelectTrigger className="w-48" data-fms-field="DocStatus">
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

          {isHeaderFieldVisible("DocDate") && (
            <div className="flex justify-end items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0 text-right">Posting Date</AppLabel>
              <Input type="date" {...register("DocDate")} className="h-8 w-48" disabled={isHeaderDisabled || !isHeaderFieldEnabled("DocDate")} onChange={(e) => {
                register("DocDate").onChange(e);
                setDocDate(e.target.value);
              }} />
            </div>
          )}

          {isHeaderFieldVisible("DocDueDate") && (
            <div className="flex justify-end items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0 text-right">
                {getDateLabel(config.type)}
              </AppLabel>
              <Input type="date" {...register("DocDueDate")} className="h-8 w-48" disabled={isHeaderDisabled || !isHeaderFieldEnabled("DocDueDate")} onChange={(e) => {
                register("DocDueDate").onChange(e);
                setDocDueDate(e.target.value);
              }} />
            </div>
          )}

          {isHeaderFieldVisible("TaxDate") && (
            <div className="flex justify-end items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0 text-right">Document Date</AppLabel>
              <Input type="date" {...register("TaxDate")} className="h-8 w-48" disabled={isHeaderDisabled || !isHeaderFieldEnabled("TaxDate")} onChange={(e) => {
                register("TaxDate").onChange(e);
                setTaxDate(e.target.value);
              }} />
            </div>
          )}

        {config.type === DocumentType.Quotation &&
  isHeaderFieldVisible("BranchRegNo") && (
    <div className="flex justify-end items-center w-full gap-3">
      <AppLabel className="w-28 shrink-0 text-right">
        Branch Reg. No.
      </AppLabel>
      <Input
        type="text"
        {...register("BranchRegNo")}
        className="h-8 w-48"
        disabled={ 
          isHeaderDisabled ||
          !isHeaderFieldEnabled("BranchRegNo")
        }
        onChange={(e) => {
          register("BranchRegNo").onChange(e);
          setBranchRegNo( e.target.value);
        }}
      />
    </div>
  )}
        </div>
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
      </div>
    </div>
  );
}
