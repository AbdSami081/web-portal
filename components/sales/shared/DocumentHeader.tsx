import React, { useState, useEffect, useCallback, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import {
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useSalesDocConfig, useHeaderFetchRef } from "./SalesDocumentLayout";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { toast } from "sonner";
import {
  getDocumentsList,
  getQuotationDocument,
  getSalesDeliveryDocument,
  getSalesOrderDocument,
  getARInvoiceDocument,
  getSalesReturnDocument,
  getDraftDocument,
  closeQuotation,
  closeSalesOrder,
  closeDeliveryNote,
  closeARInvoice,
  closeSalesReturn,
  getSalesReturnRequestDocument,
  getSalesCreditMemoDocument,
  getARDownPaymentRequestDocument,
  getARDownPaymentInvoiceDocument,
} from "@/api+/sap/sales/salesService";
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
import {
  resolveDocAuthStatus,
  resolveDocWpApprStatus,
} from "@/lib/approval/approvalHeaderBadge";
import {
  redirectIfWpGeneratedDraft,
  withResolvedPostedDocument,
} from "@/lib/draftNavigation";
import { findDraftByNumber } from "@/api+/sap/draft/draftService";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useDocumentRights } from "@/hooks/useDocumentRights";

const statusMap: Record<string, string> = {
  bost_Open: "Open",
  bost_Close: "Closed",
};

const FATHER_TYPE_MAP: Record<string, string> = {
  P: "cPayments_sum",
  D: "cDelivery_sum",
};

const mapFatherType = (raw: string): string =>
  FATHER_TYPE_MAP[raw.trim().toUpperCase()] || raw;

export function DocumentHeader() {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [businessPartners, setBusinessPartners] = useState<BusinessPartner[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const {
    customer,
    setCustomer,
    loadFromDocument,
    clearLines,
    reset,
    setDocDate,
    setDocDueDate,
    setTaxDate,
    setCurrency,
    setComments,
  } = useSalesDocument();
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
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [withholdingDocument, setWithholdingDocument] = useState<Record<string, unknown> | null>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const PAGE_SIZE = 20;

  const isLoadedDocument = !!docEntry && Number(docEntry) > 0;
  const isHeaderDisabled = isLoadedDocument && watchedStatus === "bost_Close";
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const { assignedBranches, sessionDefaultBranch } = useBranchStore();
  const { multiBranchEnabled } = useApprovalSettings();
  const watchedBranch = watch("BPL_IDAssignedToInvoice");

  const [withholdingModalOpen, setWithholdingModalOpen] = useState(false);
  const [withholdingListModalOpen, setWithholdingListModalOpen] = useState(false);
  const [withholdingList, setWithholdingList] = useState<any[]>([]);
  const [withholdingSearch, setWithholdingSearch] = useState("");
  const [selectedWithholdingCode, setSelectedWithholdingCode] = useState("");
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

  useEffect(() => {
    if (!isLoadedDocument && !watchedBranch && sessionDefaultBranch !== null) {
      setValue("BPL_IDAssignedToInvoice", sessionDefaultBranch);
    }
  }, [isLoadedDocument, watchedBranch, sessionDefaultBranch, setValue]);

  const closeDocumentByType = (type: number, entry: number) => {
    switch (type) {
      case DocumentType.Quotation:
        return closeQuotation(entry);
      case DocumentType.Order:
        return closeSalesOrder(entry);
      case DocumentType.Delivery:
        return closeDeliveryNote(entry);
      case DocumentType.ARInvoice:
        return closeARInvoice(entry);
      case DocumentType.SalesReturn:
        return closeSalesReturn(entry);
      default:
        return Promise.reject(
          new Error("Close is not supported for this document type"),
        );
    }
  };

  const { allowedActions } = useDocumentRights(config.type);

  const handleCloseDocument = async (entry: number) => {
    if (isClosing) return;
    if (!allowedActions.includes("CloseDocument")) {
      toast.error(
        "You don't have rights to close document. Contact Portal Administration.",
      );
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
      toast.error(
        error?.response?.data?.error ||
          error?.response?.data?.message ||
          "Failed to close document",
      );
    } finally {
      setIsClosing(false);
      setCloseModalOpen(false);
    }
  };
  const fieldAccess = useSalesDocument((state) => state.fieldAccess);

  const hasFieldAccess = (fieldName: string) => fieldAccess.includes(fieldName);
  const canChangeStatus =
    isLoadedDocument && !isClosing && watchedStatus === "bost_Open";
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const docNav = useDocNavParams();
  const autoCreatedRef = React.useRef(false);
  const lastAutoNavKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const draftParam = (docNav.draft ?? searchParams.get("draft")) === "1";

    const docEntryParam = docNav.docEntry ?? searchParams.get("docEntry") ?? "";
    const draftEntryParam =
      docNav.draftEntry ?? searchParams.get("draftEntry") ?? "";

    if (!docEntryParam && !(draftParam && draftEntryParam)) return;

    const navKey = `${draftParam ? "draft" : "doc"}:${draftParam ? draftEntryParam : docEntryParam}`;
    if (lastAutoNavKeyRef.current === navKey) return;
    lastAutoNavKeyRef.current = navKey;

    setSearchValue(docEntryParam);
    fetchDocument(
      docEntryParam,
      { isDraft: draftParam },
      Number(draftEntryParam),
    );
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
    const handleContextMenu = (event: MouseEvent) => {
      if (withholdingModalOpen || withholdingListModalOpen) {
        event.preventDefault();
        setContextMenu(null);
      }
    };

    window.addEventListener("contextmenu", handleContextMenu);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(event.target as Node)
      ) {
        setContextMenu(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContextMenu(null);
    };

    window.addEventListener("click", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [withholdingModalOpen, withholdingListModalOpen]);

  useEffect(() => {
    if (docNum) {
      setSearchValue(docNum.toString());
    }
  }, [docNum]);

  const getResourceName = (type: number) => {
    switch (type) {
      case DocumentType.Quotation:
        return "Quotations";
      case DocumentType.Order:
        return "Orders";
      case DocumentType.Delivery:
        return "DeliveryNotes";
      case DocumentType.ARInvoice:
        return "Invoices";
      case DocumentType.SalesReturn:
        return "Returns";
      case DocumentType.SalesReturnRequest:
        return "ReturnRequest";
      case DocumentType.ARDownPaymentRequest:
        return "DownPayments";
      case DocumentType.ARDownPaymentInvoice:
        return "DownPayments";
      case DocumentType.ARCreditMemo:
        return "CreditNotes";
      default:
        return "";
    }
  };

  const searchRequestIdRef = useRef(0);

  const fetchDocumentsList = useCallback(
    async (isLoadMore = false, searchText?: string) => {
      const resourceName = getResourceName(config.type);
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
    [config.type, skip, PAGE_SIZE],
  );

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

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
    if (!docListModalOpen) {
      setDocumentsList([]);
    }
  }, [docListModalOpen]);

  const handleSelectBP = (bp: BusinessPartner) => {
    setCustomer(bp);
    setValue("listNum", bp.PriceListNum);

    if (bp.Currency) {
      setCurrency(bp.Currency as any);
    }

    if (config.type === DocumentType.ARInvoice) {
      setValue(
        "FatherType",
        bp.FatherType ? mapFatherType(bp.FatherType) : "",
        { shouldDirty: true },
      );
      setValue("FatherCard", bp.FatherCard || "", { shouldDirty: true });
    }

    setModalOpen(false);
  };

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const fetchUdfDefinitions = useUDFStore((state) => state.fetchDefinitions);

  const fetchDocument = async (
    docNum: string,
    opts?: { isDraft?: boolean },
    draftEntry?: number,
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
            : `Document number ${docNum} not found.`,
        );
      } else {
        fetchUdfDefinitions(config.type, true);
        setWithholdingDocument(documentData as Record<string, unknown>);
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
            },
          );
        }

        const resolvedDocument =
          opts?.isDraft || resolvedAsDraft
            ? await withResolvedPostedDocument(
                documentData as Record<string, unknown>,
                Number(documentData.DocEntry),
              )
            : (documentData as Record<string, unknown>);

        setValue(
          "DocDate",
          String(resolvedDocument.DocDate || "").split("T")[0],
        );
        setValue(
          "DocDueDate",
          String(resolvedDocument.DocDueDate || "").split("T")[0],
        );
        setValue("CardCode", resolvedDocument.CardCode);
        setValue("CardName", resolvedDocument.CardName);
        setValue("DocStatus", resolvedDocument.DocumentStatus);
        setValue("Address2", resolvedDocument.Address2);
        setValue("Address", resolvedDocument.Address);
        setValue("DocEntry", resolvedDocument.DocEntry);
        setValue("DocNum", resolvedDocument.DocNum);
        setValue("Comments", resolvedDocument.Comments);
        setComments(String(resolvedDocument.Comments || ""));
        setValue(
          "BPL_IDAssignedToInvoice",
          resolvedDocument.BPL_IDAssignedToInvoice ?? resolvedDocument.BPLId,
        );
        const resolvedAuth = resolveDocAuthStatus(resolvedDocument);
        setValue("AuthorizationStatus", resolvedAuth);
        setValue(
          "U_WP_ApprEngine",
          (resolvedDocument as any).U_WP_ApprEngine || "",
        );
        setValue(
          "U_WP_ApprStatus",
          resolveDocWpApprStatus(resolvedDocument, resolvedAuth),
        );

        if (config.type === DocumentType.ARInvoice) {
          setValue("FatherType", (resolvedDocument as any).FatherType || "");
          setValue("FatherCard", (resolvedDocument as any).FatherCard || "");
        }

        if (resolvedAsDraft) {
          useSalesDocument.getState().setLoadedDraftData(resolvedDocument);
        }

        if (
          (opts?.isDraft || resolvedAsDraft) &&
          redirectIfWpGeneratedDraft(
            router,
            pathname,
            config.type,
            resolvedDocument,
          )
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
          error.message || "An error occurred while fetching the document.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleDocumentNavigation = (event: Event) => {
      const navigation = (
        event as CustomEvent<{
          objectCode: number;
          docNum: string;
          handled: boolean;
          onComplete: () => void;
        }>
      ).detail;
      if (Number(navigation.objectCode) !== Number(config.type)) return;

      navigation.handled = true;
      void fetchDocument(navigation.docNum).finally(navigation.onComplete);
    };

    window.addEventListener(
      "portal:document-navigation",
      handleDocumentNavigation,
    );
    return () =>
      window.removeEventListener(
        "portal:document-navigation",
        handleDocumentNavigation,
      );
  }, [config.type, fetchDocument]);

  const headerFetchRef = useHeaderFetchRef();
  if (headerFetchRef) headerFetchRef.current = fetchDocument;

  const handleManualSearch = () => {
    const val = searchInputRef.current?.value || searchValue;
    fetchDocument(val);
  };

  const getWithholdingValue = (...keys: string[]) => {
    for (const key of keys) {
      const value = withholdingDocument?.[key];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return undefined;
  };

  const withholdingAmount = Number(
    getWithholdingValue("WTSum", "WTAmount", "WithholdingTaxAmount", "WithholdingAmount") || 0,
  );
  const withholdingCode = String(
    getWithholdingValue("WTCode", "WithholdingTaxCode", "TaxCode") || "",
  );

  const openHeaderContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();

    if (withholdingModalOpen || withholdingListModalOpen) {
      setContextMenu(null);
      return;
    }

    setContextMenu({ x: event.clientX, y: event.clientY });
  };

  const openInvoice = () => {
    if (!docEntry) {
      toast.error("Load an invoice first.");
      return;
    }
    router.push(`/dashboard/sales/invoice?docEntry=${docEntry}`);
  };

  const copyDocumentNumber = async () => {
    if (!docNum) {
      toast.error("Document number is not available.");
      return;
    }
    await navigator.clipboard.writeText(String(docNum));
    toast.success("Document number copied.");
  };

  const showWithholdingDetails = () => {
    if (!withholdingAmount && !withholdingCode) {
      toast.info("No withholding tax details found on this invoice.");
      return;
    }
    toast.info(
      `Withholding ${withholdingCode ? `(${withholdingCode})` : ""}: ${withholdingAmount.toLocaleString()} ${String(watch("DocCurrency") || watch("Currency") || "")}`.trim(),
    );
  };

  const getDateLabel = (type: number) => {
    switch (type) {
      case DocumentType.Order:
        return "Delivery Date";
      case DocumentType.Quotation:
        return "Valid Until";
      case DocumentType.ARInvoice:
        return "Due Date";
      case DocumentType.Delivery:
        return "Delivery Date";
      case DocumentType.SalesReturn:
        return "Due Date";
      default:
        return "Date";
    }
  };

  return (
    <div
      className="relative flex flex-col gap-2"
      onContextMenu={openHeaderContextMenu}
    >
      <div className="flex items-center justify-between gap-4">
        {/* {getFieldSettings(config.type, "headerFieds", "CardCode").visible !== false && ( */}
        {hasFieldAccess("CardCode") &&
          getFieldSettings(config.type, "headerFieds", "CardCode").visible !==
            false && (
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
                  disabled={
                    isHeaderDisabled ||
                    !getFieldSettings(config.type, "headerFieds", "CardCode")
                      .enable
                  }
                >
                  <Search className="h-5 w-5" />
                </Button>
              </div>
            </div>
          )}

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
          {config.type === DocumentType.ARInvoice && isLoadedDocument && withholdingAmount > 0 && (
            <Badge variant="outline" className="h-8 border-amber-300 bg-amber-50 px-2 text-amber-800">
              WHT {withholdingAmount.toLocaleString()}
            </Badge>
          )}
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
          {/* {getFieldSettings(config.type, "headerFieds", "CardName").visible !== false && ( */}
          {hasFieldAccess("CardName") &&
            getFieldSettings(config.type, "headerFieds", "CardName").visible !==
              false && (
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

          {/* {getFieldSettings(config.type, "headerFieds", "BPLId").visible !== false && ( */}
          {multiBranchEnabled && hasFieldAccess("BPLid") && (
            <div className="flex items-center w-full gap-3">
              <AppLabel className="w-28 shrink-0">Branch</AppLabel>
              <Select
                value={watchedBranch ? String(watchedBranch) : ""}
                onValueChange={(val) =>
                  setValue("BPL_IDAssignedToInvoice", Number(val))
                }
                disabled={
                  isHeaderDisabled ||
                  !getFieldSettings(config.type, "headerFieds", "BPLId").enable
                }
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
        </div>

        <div className="flex flex-col gap-2 w-full lg:w-1/2">
          {/* {getFieldSettings(config.type, "headerFieds", "DocStatus").visible !== false && ( */}
          {hasFieldAccess("DocStatus") &&
            getFieldSettings(config.type, "headerFieds", "DocStatus")
              .visible !== false && (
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
                  disabled={
                    !canChangeStatus ||
                    !getFieldSettings(config.type, "headerFieds", "DocStatus")
                      .enable
                  }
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

          {/* {getFieldSettings(config.type, "headerFieds", "DocDate").visible !== false && ( */}
          {hasFieldAccess("DocDate") &&
            getFieldSettings(config.type, "headerFieds", "DocDate").visible !==
              false && (
              <div className="flex justify-end items-center w-full gap-3">
                <AppLabel className="w-28 shrink-0 text-right">
                  Posting Date
                </AppLabel>
                <Input
                  type="date"
                  {...register("DocDate")}
                  className="h-8 w-48"
                  disabled={
                    isHeaderDisabled ||
                    !getFieldSettings(config.type, "headerFieds", "DocDate")
                      .enable
                  }
                  onChange={(e) => {
                    register("DocDate").onChange(e);
                    setDocDate(e.target.value);
                  }}
                />
              </div>
            )}

          {hasFieldAccess("DocDueDate") &&
            getFieldSettings(config.type, "headerFieds", "DocDueDate")
              .visible !== false && (
              <div className="flex justify-end items-center w-full gap-3">
                <AppLabel className="w-28 shrink-0 text-right">
                  {getDateLabel(config.type)}
                </AppLabel>
                <Input
                  type="date"
                  {...register("DocDueDate")}
                  className="h-8 w-48"
                  disabled={
                    isHeaderDisabled ||
                    !getFieldSettings(config.type, "headerFieds", "DocDueDate")
                      .enable
                  }
                  onChange={(e) => {
                    register("DocDueDate").onChange(e);
                    setDocDueDate(e.target.value);
                  }}
                />
              </div>
            )}

          {hasFieldAccess("TaxDate") &&
            getFieldSettings(config.type, "headerFieds", "TaxDate").visible !==
              false && (
              <div className="flex justify-end items-center w-full gap-3">
                <AppLabel className="w-28 shrink-0 text-right">
                  Document Date
                </AppLabel>
                <Input
                  type="date"
                  {...register("TaxDate")}
                  className="h-8 w-48"
                  disabled={
                    isHeaderDisabled ||
                    !getFieldSettings(config.type, "headerFieds", "TaxDate")
                      .enable
                  }
                  onChange={(e) => {
                    register("TaxDate").onChange(e);
                    setTaxDate(e.target.value);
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
          title={`Select ${getResourceName(config.type)
            .replace(/([A-Z])/g, " $1")
            .trim()}`}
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

      <Dialog
        open={withholdingModalOpen}
        onOpenChange={(open) => {
          setWithholdingModalOpen(open);
          if (open) setContextMenu(null);
        }}
      >
      <DialogContent
      className="!w-[55vw] !max-w-[85vw] sm:!max-w-[95vw] h-[65vh] overflow-y-auto"
      >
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
                onChange={(e) => {
                  setActiveWithholdingRowId(row.id);
                  updateWithholdingRow(row.id, "code", e.target.value);
                  setSelectedWithholdingCode(e.target.value);
                }}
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
                  setSelectedWithholdingCode(row.code);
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
            <Button
              type="button"
              variant="outline"
              onClick={() => setWithholdingModalOpen(false)}
            >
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

  {/* Scrollable Table Container */}
  <div className="max-h-[350px] w-full overflow-x-auto overflow-y-auto">

    <table className="w-full min-w-[600px] table-fixed text-sm">

      <thead className="sticky top-0 z-10 bg-neutral-100">
        <tr>
          <th className="w-[120px] border-b px-3 py-3 text-left">
            Code
          </th>

          <th className="w-[120px] border-b px-3 py-3 text-left">
            Name
          </th>

          <th className="w-[100px] border-b px-3 py-3 text-right">
            Rate
          </th>

          <th className="w-[100px] border-b px-3 py-3 text-right">
            Effect Date
          </th>

          <th className="w-[100px] border-b px-3 py-3 text-right">
            Currency
          </th>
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
                setSelectedWithholdingCode(code);
                setWithholdingRows((rows) =>
                  rows.map((row) =>
                    row.id === activeWithholdingRowId
                      ? {
                          ...row,
                          code,
                          name: String(item.Name || ""),
                          rate: String(item.Rate ?? ""),
                        }
                      : row,
                  ),
                );
                setWithholdingListModalOpen(false);
              }}
            >
              <td className="w-[15%] truncate px-3 py-2">
                {item.WTCode}
              </td>

              <td className="w-[25%] truncate px-3 py-2">
                {item.Name}
              </td>

              <td className="w-[15%] px-3 py-2 text-right">
                {item.Rate ?? "-"}
              </td>

              <td className="w-[25%] px-3 py-2 text-right">
                {item.EffectDate ?? "-"}
              </td>

              <td className="w-[20%] px-3 py-2 text-right">
                {item.Currency ?? "-"}
              </td>
            </tr>
          ))}

        {withholdingList.length === 0 && (
          <tr>
            <td
              colSpan={5}
              className="px-3 py-8 text-center text-neutral-500"
            >
              No withholding tax codes available
            </td>
          </tr>
        )}
      </tbody>

    </table>
  </div>
</div>


          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setWithholdingListModalOpen(false)}
            >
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
              A/R Invoice
            </div>
          {config.type === DocumentType.ARInvoice && (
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
  );
}
