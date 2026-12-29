"use client";

import { ui } from "@/lib/ui/classes";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  FieldValues,
  FormProvider,
  useForm,
  DefaultValues,
} from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilePlus2, Loader2, Keyboard, ChevronDown, Settings, Ban, Lock } from "lucide-react";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { toast } from "sonner";
import { resolveDocNavParams, clearDocNavParams, stageDocNavParams } from "@/lib/docNavParams";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { DraftSplitButton } from "@/components/shared/DraftSplitButton";
import { DraftSubmitChoice } from "@/lib/draft/draftPreference";
import { patchDraftDocument } from "@/api+/sap/draft/draftService";
import { buildPurchaseDocumentPatchPayload } from "@/lib/sap/helpers/purchasePayloadHelper";
import { hasDraftChanges } from "@/lib/approval/approvalChanges";
import { linesNeedSerialAllocation, linesNeedBatchAllocation } from "@/lib/sap/helpers/serialBatchHelper";
import { linesHaveInvalidPrice, linesHaveInvalidQuantity } from "@/lib/sap/helpers/priceValidationHelper";
import { isBranchMissing, isBranchInactive } from "@/lib/sap/helpers/branchValidationHelper";
import { openLinesForCopyFrom } from "@/lib/sap/helpers/copyFromQuantity";
import { mergeLinesFromSourceDocuments, MergedCopyFromLine } from "@/lib/sap/helpers/copyFromMerge";
import { resolveUserNames } from "@/lib/sap/helpers/userNameCache";
import { sapObjectType } from "@/lib/config/referencedDocuments";
import { CopyFromLinesPickerModal } from "@/modals/CopyFromLinesPickerModal";
import { getDocumentsList } from "@/api+/sap/common/documentService";
import { getFieldSettings, clientSettings } from "@/lib/config/Client/clientSettings";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

import { HeaderActionPortal } from "@/components/header-portal";
import { HeaderModalAction } from "@/components/header-modal-action";
import { KeyboardShortcutsContent } from "@/components/keyboard-shortcuts-content";
import HeaderActions from "@/components/Custom/HeaderAction";
import { useDocumentRights, useGlobalRights } from "@/hooks/useDocumentRights";

import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { useShallow } from "zustand/react/shallow";
import { useUDFStore } from "@/stores/useUDFStore";

import {
  DocumentConfig,
  getDocumentConfig,
} from "@/lib/config/purchase/documentConfig";

import { RelationshipMapView } from "@/components/shared/RelationshipMapView";
import { useRelationshipMapStore } from "@/stores/useRelationshipMapStore";
import { useFMS, FmsProvider } from "@/hooks/useFMS";
import { FmsKeyboardBridge } from "@/components/Custom/FmsKeyboardBridge";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import FMSSelectionModal from "@/modals/FMSSelectionModal";
import { DocumentType, DRAFT_OBJECT_TYPES } from "@/types/master/DocumentType";
import { PURCHASE_HEADER_FIELDS, PURCHASE_FOOTER_FIELDS } from "@/lib/config/documentFieldsConfig";
import { UicConfigProvider, useUicConfig, validateTemplateMandatoryFields } from "@/hooks/useDocumentTemplate";
import { UicEditOverlay } from "@/components/ui-customization/UicEditOverlay";
import { useUicPageEdit } from "@/hooks/useUicPageEdit";

import {
  getPurchaseDeliveryByBP,
  getPurchaseDeliveryDocument,
  getPurchaseOrderByBP,
  getPurchaseOrderDocument,
  getPurchaseQuotationByBP,
  getPurchaseQuotationDocument,
  getPurchaseInvoiceByBP,
  getAPInvoiceDocument,
  getGoodsReturnRequestByBP,
  getGoodsReturnRequestDocument,
  getPurchaseRequestDocument,
  getGoodsReturnDocument,
  getAPCreditMemoDocument,
} from "@/api+/sap/purchase/purchaseService";

import { UDFLayout } from "../shared/UDFSheet";
import { GenericModal } from "@/modals/GenericModal";
import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
import { CreateSerialDialog } from "@/modals/CreateSerialDialog";
import { CreateBatchDialog } from "@/modals/CreateBatchDialog";
import { planDocumentApproval, submitApprovalRequest, setWpInstanceRemarks, validateDraftChanged, interpretReApprovalResponse } from "@/api+/sap/Templates/approvalTemplate";
import { isCustomApprovalEngineResult } from "@/lib/approval/postSubmitApproval";
import { APPROVED_DOC_EDIT_BLOCKED_MSG, REJECTED_DOC_EDIT_BLOCKED_MSG } from "@/lib/approval/approvalCondition";
import { runReopenApproval } from "@/lib/approval/reopenApproval";
import { resolveApprovalHeaderBadges, mapAuthorizationStatus, isAuthorizationWithout, resolveLiveApprovalStatus, approvalFlagsFromStatus, resolveWorkflowHeaderBadges, isWpGeneratedStatus } from "@/lib/approval/approvalHeaderBadge";
import { finishDraftSubmitNavigation, isDraftModulePath } from "@/lib/draftNavigation";
import { WpDraftApprovalActions } from "@/components/approval/WpDraftApprovalActions";
import { useUserHasApprovalTemplate } from "@/hooks/useApprovalDocuments";
import { ApprovalTemplate } from "@/types/template.type";
import { RequestDocumentGenerationModal } from "@/modals/RequestDocumentGenerationModal";
import { useAuth } from "@/context/authContext";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";
import { isRouteAllowed } from "@/lib/menu-data";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { WithholdingTaxMenu } from "@/components/shared/withholdingTax/WithholdingTaxMenu";
import { WithholdingTaxTableModal } from "@/components/shared/withholdingTax/WithholdingTaxTableModal";

const COPY_TO_RESERVE_INVOICE_VALUE = "reserve-invoice";
const COPY_TO_AP_DOWNPAYMENT_REQUEST_VALUE = "apdownpaymentrequest";

const PurchaseDocContext = createContext<DocumentConfig | null>(null);

export const usePurchaseDocConfig = () => {
  const context = useContext(PurchaseDocContext);
  if (!context) throw new Error("usePurchaseDocConfig must be used within PurchaseDocumentLayout");
  return context;
};

export type FetchDocumentHandler = (docNum: string) => void | Promise<void>;
const HeaderFetchContext = createContext<React.MutableRefObject<FetchDocumentHandler | null> | null>(null);
export const useHeaderFetchRef = () => useContext(HeaderFetchContext);

// Bridges the title bar's "Close document" menu item (rendered here, in
// PurchaseDocumentLayout) to the actual close confirmation + API call logic,
// which lives inside PurchaseVendorHeader (it needs the document's status/
// rights state that only that component has). Same ref-bridging pattern as
// HeaderFetchContext above.
export type CloseDocumentHandler = () => void;
const HeaderCloseContext = createContext<React.MutableRefObject<CloseDocumentHandler | null> | null>(null);
export const useHeaderCloseRef = () => useContext(HeaderCloseContext);

interface PurchaseDocumentLayoutProps<T extends FieldValues> {
  schema: z.ZodType<T>;
  defaultValues: T;
  onSubmit: (data: T) => Promise<void | { DocEntry?: number; IsDraft?: boolean | string; [key: string]: any }>;
  onSaveDraft?: (data: T) => Promise<{ DraftEntry?: number; DocEntry?: number; DocNum?: number } | void>;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  docType: DocumentType;
  title?: string;
}

export function PurchaseDocumentLayout<T extends FieldValues>(props: PurchaseDocumentLayoutProps<T>) {
  return (
    <UicConfigProvider objType={props.docType}>
      <PurchaseDocumentLayoutInner {...props} />
    </UicConfigProvider>
  );
}

const PURCHASE_FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [...PURCHASE_HEADER_FIELDS, ...PURCHASE_FOOTER_FIELDS].map((f) => [f.key, f.title])
);

const PURCHASE_EDIT_ORDER: Record<string, number> = Object.fromEntries(
  Object.keys(PURCHASE_FIELD_LABELS).map((key, index) => [key, (index + 1) * 10])
);

function PurchaseDocumentLayoutInner<T extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  onSaveDraft,
  children,
  actions,
  docType,
  title,
}: PurchaseDocumentLayoutProps<T>) {
  const { mandatoryKeys } = useUicConfig();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const uicEdit = useUicPageEdit(docType);
  const docNav = resolveDocNavParams(searchParams, pathname);
  const headerBadges = React.useMemo(() => resolveApprovalHeaderBadges(docNav), [docNav]);

  const [approvalTemplates, setApprovalTemplates] = useState<ApprovalTemplate[]>([]);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [pendingFinalData, setPendingFinalData] = useState<T | null>(null);
  const [isCheckingApproval, setIsCheckingApproval] = useState(false);
  const [pendingReApproval, setPendingReApproval] = useState<{ draftId: number; docType: string | number } | null>(null);
  const relMapStore = useRelationshipMapStore();

  const methods = useForm<T>({
    resolver: zodResolver(schema as any),
    defaultValues: defaultValues as DefaultValues<T>,
    mode: "onSubmit",
  });

  const { handleSubmit, reset, watch, setValue, formState: { isSubmitting, isDirty, errors } } = methods;
  const { reset: lineReset, lines, requester, DocEntry, loadFromDocument, isCopying, setIsCopying, udfs: storeUdfs, loadedDraftData, fieldAccess, documentMode, currency } = usePurchaseDocument(
    useShallow(state => ({
      reset: state.reset,
      lines: state.lines,
      requester: state.requester,
      DocEntry: state.DocEntry,
      loadFromDocument: state.loadFromDocument,
      isCopying: state.isCopying,
      setIsCopying: state.setIsCopying,
      udfs: state.udfs,
      loadedDraftData: state.loadedDraftData,
      fieldAccess: state.fieldAccess,
      documentMode: state.documentMode,
      currency: state.currency,
    }))
  );

  const authStatus = watch("AuthorizationStatus" as any);
  const wpApprStatus = watch("U_WP_ApprStatus" as any);
  const authWithout = isAuthorizationWithout(authStatus);
  const authBadge = mapAuthorizationStatus(authStatus);
  const liveApproval = approvalFlagsFromStatus(
    resolveLiveApprovalStatus(docNav.approvalStatus, authStatus),
    !!docNav.draftEntry,
    !!docNav.approvalRequestCode
  );
  const wpGenerated = isWpGeneratedStatus(authStatus, wpApprStatus);
  const isApprovedDraft = !wpGenerated && liveApproval.isApprovedDraft;
  const isRejectedApproval = liveApproval.isRejectedApproval;
  const isPendingApproval = liveApproval.isPendingApproval;
  const hasNavApproval = !!docNav.approvalStatus || !!docNav.approvalRequestCode;
  const approvalApplies = useUserHasApprovalTemplate(docType, pathname);
  const documentLoaded = Number(DocEntry) > 0 || !!loadedDraftData;
  const isPostedLoaded = Number(DocEntry) > 0 && !loadedDraftData && !docNav.draftEntry;
  const { draftBadgeVisible, statusBadge } = resolveWorkflowHeaderBadges({
    authWithout,
    documentLoaded,
    authBadge,
    headerBadges,
    wpApprStatus,
    authorizationStatus: authStatus,
    approvalApplies,
    hasNavApproval,
    loadedDraftData,
    isPostedLoaded,
  });

  const docStatus = watch("DocStatus" as any);
  const docEntry = watch("DocEntry" as any);

  const isEditMode = docEntry && Number(docEntry) > 0;
  const normalizedStatus = docStatus?.toString().replace("bost_", "");
  const shouldHideSubmit = isEditMode && normalizedStatus === "Close";
  const router = useRouter();
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [selectedCopyTo, setSelectedCopyTo] = useState<string>("");
  const [copyFromOpen, setCopyFromOpen] = useState(false);
  const [copyFromType, setCopyFromType] = useState<DocumentType | null>(null);
  const [copyFromData, setCopyFromData] = useState<any[]>([]);
  const [copyFromHasMore, setCopyFromHasMore] = useState(false);
  const [copyFromSkip, setCopyFromSkip] = useState(0);
  const [isLoadingCopyFrom, setIsLoadingCopyFrom] = useState(false);
  const [selectedCopyFrom, setSelectedCopyFrom] = useState<string>("");
  const [copyFromPickerOpen, setCopyFromPickerOpen] = useState(false);
  const [copyFromPickerLines, setCopyFromPickerLines] = useState<MergedCopyFromLine[]>([]);
  const [copyFromPickerHeaderDoc, setCopyFromPickerHeaderDoc] = useState<any>(null);
  const [isLoadingDocument, setIsLoadingDocument] = useState(false);
  const [isLoadingCopyTo, setIsLoadingCopyTo] = useState(false);
  const [serialModalOpen, setSerialModalOpen] = useState(false);
  const [createBatchModalOpen, setCreateBatchModalOpen] = useState(false);
  const [createSerialModalOpen, setCreateSerialModalOpen] = useState(false);
  const [pendingData, setPendingData] = useState<T | null>(null);
  const lastDefaultValuesRef = React.useRef<string | null>(null);
  const headerFetchRef = React.useRef<FetchDocumentHandler | null>(null);
  const headerCloseRef = React.useRef<CloseDocumentHandler | null>(null);
  const submitModeRef = React.useRef<"default" | "view">("default");
  const formRef = React.useRef<HTMLFormElement>(null);

  const [fmsSelectionOpen, setFmsSelectionOpen] = useState(false);
  const [fmsSelectionData, setFmsSelectionData] = useState<{
    rows: Record<string, unknown>[];
    columns: string[];
    targetField: string;
    onSelect: (val: string) => void;
  }>({ rows: [], columns: [], targetField: "", onSelect: () => {} });

  const fms = useFMS({
    docType,
    control: methods.control,
    setValue: methods.setValue,
    getValues: methods.getValues,
    getLines: () => usePurchaseDocument.getState().lines as any,
    onMultipleResults: (rows, columns, targetField, onSelect) => {
      setFmsSelectionData({ rows, columns, targetField, onSelect });
      setFmsSelectionOpen(true);
    },
  });

  const ResetForm = () => {
    const today = new Date().toISOString().split("T")[0];
    reset({
      ...defaultValues,
      CardCode: "",
      CardName: "",
      Comments: "",
      DocNum: 0,
      DocEntry: 0,
      DocDate: today,
      DocDueDate: today,
      TaxDate: today,
    } as any);
    lineReset();
    if (config.isDownPayment) {
      usePurchaseDocument.getState().setDiscountPercent(100);
      usePurchaseDocument.getState().setIsDownPayment(true);
    }
  };

  const finishAndReset = () => {
    ResetForm();
    clearDocNavParams(router, pathname);
  };

  const [isSavingDraft, setIsSavingDraft] = useState(false);

  const handleSaveDraft = async (choice: DraftSubmitChoice) => {
    if (!onSaveDraft) return;
    setIsSavingDraft(true);
    try {
      const data = methods.getValues();
      const result = await onSaveDraft(data);
      toast.success("Document saved as draft.");
      const draftEntry = (result as any)?.DraftEntry;
      if (choice === "view" && draftEntry) {
        stageDocNavParams(pathname, { draft: "1", draftEntry: String(draftEntry) });
        window.location.href = pathname;
        return;
      }
      finishAndReset();
    } catch (err) {
      toast.error(getSapErrorMessage(err) || "Failed to save draft.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const finishSubmit = async (
    data: T,
    result?: void | { DocEntry?: number; DocNum?: number; IsDraft?: boolean | string; [key: string]: any }
  ) => {
    const mode = submitModeRef.current;
    submitModeRef.current = "default";
    if (mode === "view" && !isDraftModulePath(pathname)) {
      const wasEditMode = Number((data as any).DocEntry) > 0;
      const docNumForView = wasEditMode
        ? (data as any).DocNum
        : (result && !(result as any).IsDraft ? (result as any).DocNum : undefined);
      if (docNumForView && headerFetchRef.current) {
        try {
          await headerFetchRef.current(String(docNumForView));
          return;
        } catch (err) {
          console.error("Submit & View: failed to reload document, falling back to reset", err);
        }
      }
    }
    if (finishDraftSubmitNavigation(pathname, router, docType, result, ResetForm)) {
      return;
    }
    finishAndReset();
  };

  useEffect(() => {
    const state = usePurchaseDocument.getState();
    const defaultValuesKey = JSON.stringify(defaultValues ?? {});

    if (defaultValuesKey === lastDefaultValuesRef.current) {
      return;
    }

    lastDefaultValuesRef.current = defaultValuesKey;

    if (isCopying) {
      reset({
        ...defaultValues,
        CardCode: state.requester?.CardCode || "",
        CardName: state.requester?.CardName || "",
        DocDate: state.docDate,
        DocDueDate: state.docDueDate,
        TaxDate: state.taxDate,
        Comments: state.comments,
        DiscountPercent: state.discountPercent,
        Freight: state.freight,
        Rounding: state.rounding,
        ...state.udfs,
      } as unknown as DefaultValues<T>);

      setIsCopying(false);
    } else if (!isDirty) {
      ResetForm();
    }
  }, [defaultValues, isCopying, isDirty, lineReset, reset, setIsCopying]);

  const COPY_FROM_PAGE_SIZE = 20;

  const fetchCopyFromData = async (type: DocumentType, isLoadMore = false) => {
    if (!requester?.CardCode) return;
    const nextSkip = isLoadMore ? copyFromSkip + COPY_FROM_PAGE_SIZE : 0;
    setIsLoadingCopyFrom(true);
    try {
      let data: any[] | null = [];
      let hasMore = false;
      if (type === DocumentType.PurchaseQuotation) {
        data = await getPurchaseQuotationByBP(requester.CardCode, 0, 20, documentMode);
      } else if (type === DocumentType.PurchaseOrder) {
        data = await getPurchaseOrderByBP(requester.CardCode, 0, 20, documentMode);
      }
      else if (type === DocumentType.PurchaseRequests) {
        const rawData = await getDocumentsList("PurchaseRequests", nextSkip, COPY_FROM_PAGE_SIZE, undefined, true);
        data = (rawData || []).map((item: any) => ({
          ...item,
          RefDate: item.DocDate,
          DueDate: item.DocDueDate,
          // SAP Service Layer misspells this header field "RequriedDate" (not
          // "RequiredDate") on marketing documents.
          RequiredDate: item.RequriedDate ?? item.RequiredDate,
          Remarks: item.Comments,
        }));
        hasMore = Boolean((rawData as { hasMore?: boolean } | null)?.hasMore) || (data?.length ?? 0) === COPY_FROM_PAGE_SIZE;
      }
      else if (type === DocumentType.GoodsReceiptPO) {
        data = await getPurchaseDeliveryByBP(requester.CardCode, 0, 20, documentMode);
      }
      else if (type === DocumentType.APInvoice) {
        data = await getPurchaseInvoiceByBP(requester.CardCode, 0, 20, documentMode);
      }
      else if (type === DocumentType.GoodsReturnRequest) {
        data = await getGoodsReturnRequestByBP(requester.CardCode, 0, 20, documentMode);
      }
      data = await resolveUserNames(data || []);
      if (isLoadMore && type === DocumentType.PurchaseRequests) {
        setCopyFromData((prev) => [...prev, ...(data || [])]);
      } else {
        setCopyFromData(data || []);
      }
      setCopyFromSkip(nextSkip);
      setCopyFromHasMore(hasMore);
      setCopyFromOpen(true);
    } catch (err) {
      toast.error("Failed to fetch documents");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const isApprovalDraftContext =
    isApprovedDraft || isRejectedApproval || isPendingApproval || !!docNav.draftEntry;

  const getSubmitButtonText = () => {
    if (isSubmitting) return "Saving...";
    if (isApprovalDraftContext) return "Create";
    if (docEntry === "0" || !isEditMode) return "Submit";
    if (isEditMode && docStatus === "bost_Open") return "Update";
    return "";
  };

  const getSubmitAndViewButtonText = () => {
    if (isApprovalDraftContext) return "Create & View";
    return isEditMode ? "Update & View" : "Submit & View";
  };

  const isApDownPaymentRequestPage = pathname?.toLowerCase().includes("apdownpaymentrequest") ?? false;

  const copyToOptions = (() => {
    if (isApDownPaymentRequestPage) return [DocumentType.APDownPaymentInvoice];

    switch (docType) {
      case DocumentType.PurchaseRequests:
        return [
          DocumentType.PurchaseQuotation,
          DocumentType.PurchaseOrder,
          DocumentType.APInvoice,
        ];
      case DocumentType.PurchaseQuotation:
        return [
          DocumentType.PurchaseOrder,
          DocumentType.GoodsReceiptPO,
          DocumentType.APInvoice,
          DocumentType.APDownPaymentInvoice,
        ];

      case DocumentType.PurchaseOrder:
        return [DocumentType.GoodsReceiptPO, DocumentType.APInvoice, DocumentType.APDownPaymentInvoice];

      case DocumentType.GoodsReceiptPO:
        return [DocumentType.APInvoice, DocumentType.APCreditMemo, DocumentType.GoodsReturn];

      case DocumentType.APInvoice:
        return [DocumentType.APCreditMemo];

      case DocumentType.GoodsReturnRequest:
        return [DocumentType.GoodsReturn];

      case DocumentType.APDownPaymentInvoice:
        return [DocumentType.APInvoice];

      default:
        return [];
    }
  })();

  const COPY_TO_ROUTES: Partial<Record<DocumentType, string>> = {
    [DocumentType.PurchaseQuotation]: "/dashboard/purchase/quotation/new",
    [DocumentType.PurchaseOrder]: "/dashboard/purchase/order/new",
    [DocumentType.GoodsReceiptPO]: "/dashboard/purchase/grpo/new",
    [DocumentType.APInvoice]: "/dashboard/purchase/invoice/new",
    [DocumentType.APCreditMemo]: "/dashboard/purchase/apcreditmemo",
    [DocumentType.GoodsReturn]: "/dashboard/purchase/goodsreturn",
    [DocumentType.APDownPaymentInvoice]: "/dashboard/purchase/apdownpaymentinvoice",
  };

  const allowedCopyToOptions = copyToOptions.filter((dt) => {
    const route = COPY_TO_ROUTES[dt];
    return route ? isRouteAllowed(route, user?.allowedModules) : false;
  });

  const canCopyToReserveInvoice = isRouteAllowed("/dashboard/purchase/reserve-invoice/new", user?.allowedModules);
  const canCopyToApDownPaymentRequest = isRouteAllowed("/dashboard/purchase/apdownpaymentrequest", user?.allowedModules);

  const handleCopyClick = (selected?: string) => {
    const copyType = selected || selectedCopyTo;

    if (!DocEntry) {
      setSelectedCopyTo("");
      toast.error("Please save or select a document first!");
      return;
    }
    setIsLoadingCopyTo(true);
    clearDocNavParams();

    const state = usePurchaseDocument.getState();
    const sourceDocNum = state.DocNum;
    const existingComments = (state.comments || "").trim();
    const copyToText = `Copy To Based on ${config.title} ${sourceDocNum}`;
    const updatedComments = existingComments ? `${existingComments}\n${copyToText}` : copyToText;

    const openLines = openLinesForCopyFrom(state.lines as any[], state.documentMode === "service");
    if (state.lines.length > 0 && openLines.length === 0) {
      setIsLoadingCopyTo(false);
      toast.warning("This document has no remaining open quantity to copy.");
      return;
    }

    const sourceObjectCode = Number(sapObjectType(docType));
    const stampedLines = openLines.map((line: any) => ({
      ...line,
      BaseType: sourceObjectCode,
      BaseEntry: state.DocEntry,
      BaseLine: line.LineNum,
    }));

    usePurchaseDocument.setState({ comments: updatedComments, lines: stampedLines as any });

    if (copyType === DocumentType.PurchaseRequests.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/request/new");
    }
    else if (copyType === DocumentType.PurchaseQuotation.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/quotation/new");
    }
    else if (copyType === DocumentType.PurchaseOrder.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/order/new");
    } else if (copyType === DocumentType.GoodsReceiptPO.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/grpo/new");
    } else if (copyType === DocumentType.APInvoice.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/invoice/new");
    } else if (copyType === COPY_TO_RESERVE_INVOICE_VALUE) {
      setIsCopying(true);
      router.push("/dashboard/purchase/reserve-invoice/new");
    } else if (copyType === DocumentType.APCreditMemo.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/apcreditmemo");
    } else if (copyType === DocumentType.GoodsReturn.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/goodsreturn");
    } else if (copyType === DocumentType.APDownPaymentInvoice.toString()) {
      setIsCopying(true);
      router.push("/dashboard/purchase/apdownpaymentinvoice");
    } else if (copyType === COPY_TO_AP_DOWNPAYMENT_REQUEST_VALUE) {
      setIsCopying(true);
      router.push("/dashboard/purchase/apdownpaymentrequest");
    } else {
      toast.info("Copy to this document type is not implemented yet.");
    }
  };

  const config = React.useMemo(() => getDocumentConfig(docType, pathname), [docType, pathname]);
  const { allowedActions, menuId } = useDocumentRights(docType);
  const { allowedActions: globalAllowedActions } = useGlobalRights();
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);

  React.useEffect(() => {
    fetchUdfDefinitions(docType, false, pathname);
  }, [docType, fetchUdfDefinitions, pathname]);

  const setFieldAccess = usePurchaseDocument((state) => state.setFieldAccess);
  useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);

  React.useEffect(() => {
    usePurchaseDocument.getState().setIsDownPayment(!!config.isDownPayment);
  }, [config.isDownPayment]);

  // Withholding Tax right-click menu, wrapped around the whole document (header +
  // items + footer) rather than just the header fields, so it fires anywhere on the
  // document per spec §2 ("document header area" meant broadly - confirmed with the
  // user that a narrower header-only wrap left most of the page unresponsive).
  const { WithholdingTaxPHandle, loaded: wtaxApprovalSettingsLoaded } = useApprovalSettings();
  const wtaxBpSubject = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const wtaxLines = usePurchaseDocument((s) => s.lines);
  const wtaxRowCount = useWithholdingTaxStore((s) => s.rows.length);
  const [wtaxTableOpen, setWtaxTableOpen] = useState(false);
  const isApplicableWTaxDocType =
    docType === DocumentType.APInvoice ||
    docType === DocumentType.APCreditMemo ||
    docType === DocumentType.APDownPaymentInvoice;
  // Once a document's own WithholdingTaxDataCollection has been hydrated into rows,
  // keep the UI showing them regardless of the BP-liability fetch's timing - a document
  // that already carries saved WTax data should never have it silently hidden.
  const isWTaxUiEnabled =
    isApplicableWTaxDocType &&
    ((wtaxApprovalSettingsLoaded && WithholdingTaxPHandle === "Y" && wtaxBpSubject === "boYES") ||
      wtaxRowCount > 0);
  const wtaxDocEntry = (methods.watch as (name: string) => any)("DocEntry");
  // APInvoice/APCreditMemo lock everything but Comments/Attachments once posted
  // (PostedDocumentUpdateDto) - the WTax table is view-only there on reopen.
  const isWTaxReadOnly =
    !!wtaxDocEntry &&
    Number(wtaxDocEntry) > 0 &&
    (docType === DocumentType.APInvoice || docType === DocumentType.APCreditMemo);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      const errorFields = Object.keys(errors).join(", ");
      toast.error(`Please fix validation errors in: ${errorFields}`);
    }
  }, [errors]);

  const sourceLabelForCopyFromType = (type: DocumentType | null) =>
    type === DocumentType.PurchaseQuotation ? 'Purchase Quotation' :
    type === DocumentType.PurchaseOrder ? 'Purchase Order' :
    type === DocumentType.GoodsReceiptPO ? 'Goods Receipt PO' :
    type === DocumentType.APInvoice ? 'A/P Invoice' :
    type === DocumentType.GoodsReturnRequest ? 'Goods Return Request' :
    type === DocumentType.PurchaseRequests ? 'Purchase Request' :
    type === DocumentType.GoodsReturn ? 'Goods Return' :
    type === DocumentType.APCreditMemo ? 'A/P Credit Memo' : 'Document';

  const fetchPurchaseCopyFromDoc = async (type: DocumentType, docNum: any) => {
    if (type === DocumentType.PurchaseQuotation) return getPurchaseQuotationDocument(docNum);
    if (type === DocumentType.PurchaseOrder) return getPurchaseOrderDocument(docNum);
    if (type === DocumentType.GoodsReceiptPO) return getPurchaseDeliveryDocument(docNum);
    if (type === DocumentType.APInvoice) return getAPInvoiceDocument(docNum);
    if (type === DocumentType.GoodsReturnRequest) return getGoodsReturnRequestDocument(docNum);
    if (type === DocumentType.PurchaseRequests) return getPurchaseRequestDocument(docNum);
    if (type === DocumentType.GoodsReturn) return getGoodsReturnDocument(docNum);
    if (type === DocumentType.APCreditMemo) return getAPCreditMemoDocument(docNum);
    return null;
  };

  const handleCopyFromSelect = async (docNumOrNums: any) => {
    const docNums = Array.isArray(docNumOrNums) ? docNumOrNums : [docNumOrNums];
    if (docNums.length === 0 || !copyFromType) return;
    setIsLoadingDocument(true);
    try {
      const docs = (
        await Promise.all(docNums.map((docNum) => fetchPurchaseCopyFromDoc(copyFromType, docNum)))
      ).filter((doc) => !!doc);

      if (docs.length === 0) {
        toast.error("Failed to load document(s)");
        return;
      }

      const { lines, error, headerDoc } = mergeLinesFromSourceDocuments(
        docs.map((doc) => ({ doc, docType: copyFromType })),
        docs[0].DocType === "dDocument_Service",
        [{ label: "Vendor", getValue: (doc) => doc.CardCode }]
      );

      if (error) {
        toast.error(error);
        return;
      }
      if (lines.length === 0) {
        toast.warning("Selected document(s) have no remaining open quantity to copy.");
        return;
      }

      setCopyFromPickerLines(lines);
      setCopyFromPickerHeaderDoc(headerDoc);
      setCopyFromPickerOpen(true);
    } catch (err) {
      toast.error("Failed to load document");
    } finally {
      setIsLoadingDocument(false);
    }
  };

  const handleCopyFromLinesConfirm = (lines: MergedCopyFromLine[]) => {
    if (!copyFromPickerHeaderDoc || !copyFromType) return;
    const sourceLabel = sourceLabelForCopyFromType(copyFromType);
    const sourceDocNums = Array.from(new Set(lines.map((l) => l._sourceDocNum)));

    loadFromDocument({ ...copyFromPickerHeaderDoc, DocumentLines: lines }, copyFromType);
    const existingComments = ((copyFromPickerHeaderDoc.Comments !== undefined && copyFromPickerHeaderDoc.Comments !== null) ? copyFromPickerHeaderDoc.Comments : (copyFromPickerHeaderDoc.comments || "")).trim();
    const copyFromText = `Copy From Based on ${sourceLabel} ${sourceDocNums.join(", ")}`;
    const updatedComments = existingComments ? `${existingComments}\n${copyFromText}` : copyFromText;
    usePurchaseDocument.getState().setComments(updatedComments);
    setValue("Comments" as any, updatedComments as any, { shouldDirty: true });
    toast.success(`Copied from ${sourceDocNums.length} ${sourceLabel}${sourceDocNums.length > 1 ? "s" : ""}`);
  };

  const isReserveInvoicePage = pathname?.toLowerCase().includes("reserve-invoice") ?? false;

  const copyFromOptions = (() => {
    if (isApDownPaymentRequestPage) return [DocumentType.PurchaseOrder, DocumentType.PurchaseQuotation];
    if (docType === DocumentType.APDownPaymentInvoice) return [DocumentType.PurchaseOrder, DocumentType.PurchaseQuotation];
    if (docType === DocumentType.PurchaseQuotation) return [DocumentType.PurchaseRequests];
    if (docType === DocumentType.PurchaseOrder) return [DocumentType.PurchaseQuotation, DocumentType.PurchaseRequests];
    if (docType === DocumentType.GoodsReceiptPO) return [DocumentType.PurchaseOrder, DocumentType.PurchaseQuotation];
    if (docType === DocumentType.APInvoice) {
      return isReserveInvoicePage
        ? [DocumentType.PurchaseOrder, DocumentType.PurchaseQuotation]
        : [DocumentType.GoodsReceiptPO, DocumentType.PurchaseOrder, DocumentType.PurchaseQuotation];
    }
    if (docType === DocumentType.APCreditMemo) return [DocumentType.APInvoice, DocumentType.GoodsReceiptPO];
    if (docType === DocumentType.GoodsReturn) return [DocumentType.GoodsReturnRequest, DocumentType.GoodsReceiptPO];
    if (docType === DocumentType.GoodsReturnRequest) return [DocumentType.GoodsReceiptPO];
    return [];
  })();

  return (
    <PurchaseDocContext.Provider value={config}>
     <FmsProvider value={fms}>
      <FormProvider {...methods}>
        <FmsKeyboardBridge />
        <FieldNameInspector allowedActions={allowedActions} />
        <UicEditOverlay
          enabled={uicEdit.enabled}
          templateName={uicEdit.templateName}
          tmplCode={uicEdit.templateCode}
          objType={uicEdit.objType}
          defaultOrder={PURCHASE_EDIT_ORDER}
          fieldLabels={PURCHASE_FIELD_LABELS}
          onExit={uicEdit.exit}
        >
        <form
          ref={formRef}
          onSubmit={handleSubmit(async (data) => {
            if (uicEdit.enabled) return;
            const state = usePurchaseDocument.getState();
            const currentUserId = user?.sapUserId;

            const missingMandatoryFields = validateTemplateMandatoryFields(
              mandatoryKeys,
              data as unknown as Record<string, unknown>,
              PURCHASE_FIELD_LABELS
            );
            if (missingMandatoryFields.length > 0) {
              toast.error(`Please fill in the required field(s): ${missingMandatoryFields.join(", ")}`);
              return;
            }

            if (linesHaveInvalidQuantity(state.lines) && documentMode === "items") {
              toast.info("One or more items have a quantity of 0 or less. Please set a valid quantity before submitting.");
              return;
            }
            if (
              linesHaveInvalidPrice(state.lines) &&
              documentMode === "items" &&
              !globalAllowedActions.includes("ZeroPriceDocument")
            ) {
              toast.error("You don't have rights to save document with zero price. Contact your administrator.");
              return;
            }
            if (isBranchMissing((data as any).BPL_IDAssignedToInvoice)) {
              toast.error("Please select a branch before submitting.");
              return;
            }

            if (isBranchInactive((data as any).BPL_IDAssignedToInvoice)) {
              toast.error("The selected branch is inactive. Please choose an active branch before submitting.");
              return;
            }

            const isSerialBatchPurchaseDoc = [
              DocumentType.GoodsReceiptPO,
              DocumentType.APInvoice,
              DocumentType.APCreditMemo,
            ].includes(docType);
            const isGrpo = docType === DocumentType.GoodsReceiptPO;

            if (isSerialBatchPurchaseDoc && linesNeedSerialAllocation(state.lines)) {
              setPendingData(data as unknown as T);
              if (isGrpo) {
                setCreateSerialModalOpen(true);
              } else {
                setSerialModalOpen(true);
              }
              return;
            }

            if (isSerialBatchPurchaseDoc && linesNeedBatchAllocation(state.lines)) {
              setPendingData(data as unknown as T);
              if (isGrpo) {
                setCreateBatchModalOpen(true);
              } else {
                setBatchModalOpen(true);
              }
              return;
            }

            if (isRejectedApproval && docNav.draftEntry) {
              toast.info(REJECTED_DOC_EDIT_BLOCKED_MSG);
              return;
            }

           if (isPendingApproval && docNav.draftEntry) {
              toast.info("This document is currently awaiting approval. You cannot modify it until it has been approved or rejected.");
              return;
            }

            if (isApprovedDraft && docNav.draftEntry) {
              const approvedSnapshot = state.loadedDraftData;
              const currentHeader = {
                ...(data as any),
                DiscountPercent: state.discountPercent,
                Freight: state.freight,
                Rounding: state.rounding,
              };
              const approvedChanged = hasDraftChanges(approvedSnapshot, state.lines, currentHeader);
              const confirmedUnchanged = approvedChanged
                ? false
                : !(await validateDraftChanged(Number(docNav.draftEntry), state.lines, currentHeader));
              if (confirmedUnchanged) {
                try {
                  const result = await onSubmit(data as unknown as T);
                  await finishSubmit(data as unknown as T, result);
                  return;
                } catch (err: any) {
                  const msg = err?.response?.data?.Message || err?.message || "";
                  if (!/updated after it was approved|already updated after|updated after approval|re-?approv/i.test(msg)) {
                    toast.error(msg || "Failed to create the document");
                    return;
                  }
                }
              }

              toast.info(APPROVED_DOC_EDIT_BLOCKED_MSG);
              return;
            }

            if (currentUserId) {
              setIsCheckingApproval(true);
              try {
                const stateForApproval = usePurchaseDocument.getState();
                const isServiceDoc = stateForApproval.documentMode === "service";
                const activeTemplates = await planDocumentApproval(currentUserId, docType, {
                  ...(data as object),
                  DocType: isServiceDoc ? "dDocument_Service" : "dDocument_Items",
                  ItemType: isServiceDoc ? "dit_Service" : "dit_Item",
                  documentMode: stateForApproval.documentMode,
                  DiscountPercent: stateForApproval.discountPercent,
                  DocTotal: stateForApproval.DocTotal,
                  TotalBeforeDiscount: stateForApproval.TotalBeforeDiscount,
                  DocumentLines: stateForApproval.lines.map((line) =>
                    isServiceDoc
                      ? {
                          ...line,
                          // Service amounts live on LineTotal; keep Quantity out of
                          // approval evaluation so CondId 5 uses the service amount.
                          Quantity: undefined,
                          LineTotal: Number(line.LineTotal) || 0,
                          UnitPrice: Number(line.LineTotal) || Number(line.Price) || 0,
                          ItemType: "dit_Service",
                        }
                      : { ...line, ItemType: "dit_Item" }
                  ),
                });
                if (activeTemplates && activeTemplates.length > 0) {
                  setApprovalTemplates(activeTemplates);
                  setPendingFinalData(data as unknown as T);
                  setApprovalModalOpen(true);
                  setIsCheckingApproval(false);
                  return;
                }
              } catch (err: any) {
                const message = err?.response?.data?.Message || err?.response?.data?.message;
                toast.error(message || "The approval query could not be checked. The document was not saved.");
                return;
              } finally {
                setIsCheckingApproval(false);
              }
            }

            try {
              const result = await onSubmit(data as unknown as T);
              await finishSubmit(data as unknown as T, result);
            } catch (error) {
              console.error("Submit Error:", error);
            }
          })}
          className={ui.page}
        >
          <HeaderActionPortal>
            <HeaderActions
              DocEntry={DocEntry || 0}
              objectCode={docType}
              reset={reset}
              defaultValues={defaultValues}
              resetStore={ResetForm}
              allowedActions={allowedActions}
              menuId={menuId ?? undefined}
            />
          </HeaderActionPortal>

          <div className={ui.pageTitlebar}>
            <div className="flex items-center gap-3">
              <h1 className={ui.pageTitle}>
                {title || config.title}
                {draftBadgeVisible && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600 bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.5">
                    Draft
                  </span>
                )}
                {statusBadge === "pending" && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-sky-600 bg-sky-50 border border-sky-200/60 rounded px-1.5 py-0.5">
                    Pending
                  </span>
                )}
                {statusBadge === "approved" && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-600 bg-emerald-50 border border-emerald-200/60 rounded px-1.5 py-0.5">
                    Approved
                  </span>
                )}
                {statusBadge === "rejected" && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-rose-600 bg-rose-50 border border-rose-200/60 rounded px-1.5 py-0.5">
                    Rejected
                  </span>
                )}
                {statusBadge === "generated" && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-violet-600 bg-violet-50 border border-violet-200/60 rounded px-1.5 py-0.5">
                    Generated
                  </span>
                )}
                {statusBadge === "canceled" && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 bg-slate-50 border border-slate-200/60 rounded px-1.5 py-0.5">
                    Canceled
                  </span>
                )}
                <WpDraftApprovalActions
                  engine={String(watch("U_WP_ApprEngine" as never) || "")}
                  status={statusBadge}
                  draftEntry={Number(docNav.draftEntry) || undefined}
                />
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {actions && <div>{actions}</div>}

              {/* Document settings menu - SAP-style gear dropdown next to the
                  document title. Close reuses the existing close confirmation
                  flow in PurchaseVendorHeader via headerCloseRef. Cancel has
                  no backend endpoint yet, so it's a stub for now. */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Document settings"
                  >
                    <Settings className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    disabled={!isEditMode || normalizedStatus === "Close"}
                    onClick={() => headerCloseRef.current?.()}
                  >
                    <Lock className="size-4" /> Close document
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      toast.info("Cancel document is not available yet. It needs a backend endpoint first.")
                    }
                  >
                    <Ban className="size-4" /> Cancel document
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className={ui.pageBody}>
            {relMapStore.isOpen ? (
              <RelationshipMapView
                docType={relMapStore.docType || (config.type as number)}
                docEntry={relMapStore.docEntry || Number(DocEntry)}
                docNum={relMapStore.docNum || (watch as any)("DocNum")}
                menuId={relMapStore.menuId}
                onClose={relMapStore.closeMap}
              />
            ) : (
              <HeaderFetchContext.Provider value={headerFetchRef}>
                <HeaderCloseContext.Provider value={headerCloseRef}>
                  <WithholdingTaxMenu enabled={isWTaxUiEnabled} onOpenTable={() => setWtaxTableOpen(true)}>
                    <div>{children}</div>
                  </WithholdingTaxMenu>
                </HeaderCloseContext.Provider>
              </HeaderFetchContext.Provider>
            )}
          </div>

          <WithholdingTaxTableModal
            open={wtaxTableOpen}
            onClose={() => setWtaxTableOpen(false)}
            postingDate={(methods.watch as (name: string) => any)("DocDate")}
            lines={wtaxLines}
            currency={currency}
            readOnly={isWTaxReadOnly}
          />

          {!shouldHideSubmit && !relMapStore.isOpen && (
            <div className={ui.actionBar}>
              {clientSettings.draftEnabled && config.enableDraft && onSaveDraft && !isEditMode && (
                <div className="mr-auto">
                  <DraftSplitButton
                    docTypeKey={String(docType)}
                    disabled={isSubmitting || isSavingDraft || isLoadingDocument}
                    isSaving={isSavingDraft}
                    onSaveDraft={handleSaveDraft}
                  />
                </div>
              )}

              <div className="flex items-center gap-3">
                {getFieldSettings(docType, "headerFieds", "CopyTo").visible !== false && (
                <Select
                  value={selectedCopyTo}
                  disabled={allowedCopyToOptions.length === 0 || isLoadingDocument || isLoadingCopyFrom || isLoadingCopyTo}
                  onValueChange={(value) => {
                    setSelectedCopyTo(value);
                    handleCopyClick(value);
                  }}
                >
                  <SelectTrigger
                    className={`${ui.selectPrimary} ${ui.btnAccent}`}
                    disabled={isLoadingCopyTo}
                  >
                    <div className="flex items-center gap-2">
                      {isLoadingCopyTo && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                      <SelectValue placeholder="Copy To" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {allowedCopyToOptions.includes(DocumentType.PurchaseQuotation) && (
                        <SelectItem value={DocumentType.PurchaseQuotation.toString()}>
                          Purchase Quotation
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.PurchaseOrder) && (
                        <SelectItem value={DocumentType.PurchaseOrder.toString()}>
                          Purchase Order
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.GoodsReceiptPO) && (
                        <SelectItem value={DocumentType.GoodsReceiptPO.toString()}>
                          Goods Receipt PO
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.APInvoice) && (
                        <SelectItem value={DocumentType.APInvoice.toString()}>
                          AP Invoice
                        </SelectItem>
                      )}
                      {(docType === DocumentType.PurchaseOrder || docType === DocumentType.PurchaseQuotation) && canCopyToReserveInvoice && (
                        <SelectItem value={COPY_TO_RESERVE_INVOICE_VALUE}>
                          AP Reserve Invoice
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.APCreditMemo) && (
                        <SelectItem value={DocumentType.APCreditMemo.toString()}>
                          A/P Credit Memo
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.GoodsReturn) && (
                        <SelectItem value={DocumentType.GoodsReturn.toString()}>
                          Goods Return
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.APDownPaymentInvoice) && (
                        <SelectItem value={DocumentType.APDownPaymentInvoice.toString()}>
                          A/P Down Payment Invoice
                        </SelectItem>
                      )}
                      {(docType === DocumentType.PurchaseOrder || docType === DocumentType.PurchaseQuotation) && canCopyToApDownPaymentRequest && (
                        <SelectItem value={COPY_TO_AP_DOWNPAYMENT_REQUEST_VALUE}>
                          A/P Down Payment Request
                        </SelectItem>
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                )}

                {getFieldSettings(docType, "headerFieds", "CopyFrom").visible !== false && (
                <Select
                  value={selectedCopyFrom}
                  disabled={!requester?.CardCode || copyFromOptions.length === 0 || isLoadingDocument || isLoadingCopyFrom}
                  onValueChange={(value) => {
                    const type = parseInt(value) as DocumentType;
                    setCopyFromType(type);
                    fetchCopyFromData(type);
                    setTimeout(() => setSelectedCopyFrom(""), 0);
                  }}
                >
                  <SelectTrigger
                    className={`${ui.selectPrimary} ${ui.btnAccent}`}
                    disabled={isLoadingCopyFrom || isLoadingDocument || isLoadingCopyTo}
                  >
                    <div className="flex items-center gap-2">
                      {(isLoadingCopyFrom || isLoadingDocument) && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                      <SelectValue placeholder="Copy From" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {copyFromOptions.map((type) => (
                        <SelectItem key={type} value={type.toString()}>
                          {type === DocumentType.PurchaseQuotation ? "Purchase Quotation" :
                            type === DocumentType.PurchaseOrder ? "Purchase Order" :
                              type === DocumentType.GoodsReceiptPO ? "Goods Receipt PO" :
                                type === DocumentType.APInvoice ? "A/P Invoice" :
                                  type === DocumentType.GoodsReturnRequest ? "Goods Return Request" :
                                    type === DocumentType.PurchaseRequests ? "Purchase Request" : ""}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                )}

                <ButtonGroup>
                  <Button
                    type="submit"
                    onClick={() => {
                      submitModeRef.current = "default";
                    }}
                    disabled={isSubmitting || isLoadingDocument || (isEditMode && normalizedStatus === "Close")}
                    className={`min-w-[100px] ${ui.btnAccent}`}
                  >
                    {getSubmitButtonText()}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        disabled={isSubmitting || isLoadingDocument || (isEditMode && normalizedStatus === "Close")}
                        className={`px-2 ${ui.btnAccent}`}
                        aria-label="More submit options"
                      >
                        <ChevronDown className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          submitModeRef.current = "view";
                          formRef.current?.requestSubmit();
                        }}
                      >
                        {getSubmitAndViewButtonText()}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ButtonGroup>
              </div>
            </div>
          )}
          
          <GenericModal
            title={`Select ${
              copyFromType === DocumentType.PurchaseQuotation ? 'Purchase Quotation' :
              copyFromType === DocumentType.PurchaseOrder ? 'Purchase Order' :
              copyFromType === DocumentType.GoodsReceiptPO ? 'Goods Receipt PO' :
              copyFromType === DocumentType.APInvoice ? 'A/P Invoice' :
              copyFromType === DocumentType.GoodsReturnRequest ? 'Goods Return Request' : 'Document'
            }`}
            open={copyFromOpen}
            multiple={clientSettings.multiSelectCopyFromEnabled}
            onClose={() => setCopyFromOpen(false)}
            onSelect={handleCopyFromSelect}
            data={copyFromData}
            hasMore={copyFromHasMore}
            onLoadMore={() => {
              if (copyFromType) fetchCopyFromData(copyFromType, true);
            }}
            columns={[
              { key: "DocNum", label: "Doc Num" },
              { key: "CardName", label: "Vendor Name" },
              { key: "RefDate", label: "Doc Date" },
              { key: "DueDate", label: "Due Date" },
              { key: "RequiredDate", label: "Required Date" },
              { key: "OriginatorName", label: "Originator" },
              { key: "Remarks", label: "Remarks" },
            ]}
            getSelectValue={(item) => item.DocNum}
            isLoading={isLoadingCopyFrom}
          />
          <CopyFromLinesPickerModal
            open={copyFromPickerOpen}
            onClose={() => setCopyFromPickerOpen(false)}
            lines={copyFromPickerLines}
            onConfirm={handleCopyFromLinesConfirm}
          />
          <UDFLayout docType={docType} values={storeUdfs} allowedFields={fieldAccess} />

          <SerialNumberSelectionDialog
            open={serialModalOpen}
            onClose={() => {
              setSerialModalOpen(false);
              setPendingData(null);
            }}
            onConfirm={async (selections) => {
              const state = usePurchaseDocument.getState();

              if (selections.serials) {
                Object.entries(selections.serials).forEach(([itemCode, serials]) => {
                  state.setLineSerials(itemCode, serials);
                });
              }

              const updatedLines = usePurchaseDocument.getState().lines;
              setSerialModalOpen(false);

              if (linesNeedBatchAllocation(updatedLines)) {
                setBatchModalOpen(true);
                return;
              }

              setPendingData(null);
            }}
            lines={usePurchaseDocument.getState().lines}
          />

          <BatchNumberSelectionDialog
            open={batchModalOpen}
            onClose={() => {
              setBatchModalOpen(false);
              setPendingData(null);
            }}
            onConfirm={async (selections) => {
              const state = usePurchaseDocument.getState();

              if (selections.batches) {
                Object.entries(selections.batches).forEach(([itemCode, batches]) => {
                  state.setLineBatches(itemCode, batches);
                });
              }

              setBatchModalOpen(false);
              setPendingData(null);
            }}
            lines={usePurchaseDocument.getState().lines}
          />

          <CreateSerialDialog
            open={createSerialModalOpen}
            onClose={() => {
              setCreateSerialModalOpen(false);
              setPendingData(null);
            }}
            onConfirm={async (selections) => {
              const state = usePurchaseDocument.getState();

              Object.entries(selections.serials).forEach(([itemCode, serials]) => {
                state.setLineSerials(itemCode, serials);
              });

              const updatedLines = usePurchaseDocument.getState().lines;
              setCreateSerialModalOpen(false);

              if (linesNeedBatchAllocation(updatedLines)) {
                setCreateBatchModalOpen(true);
                return;
              }

              setPendingData(null);
            }}
            lines={usePurchaseDocument.getState().lines}
          />

          <CreateBatchDialog
            open={createBatchModalOpen}
            onClose={() => {
              setCreateBatchModalOpen(false);
              setPendingData(null);
            }}
            onConfirm={async (selections) => {
              const state = usePurchaseDocument.getState();

              Object.entries(selections.batches).forEach(([itemCode, batches]) => {
                state.setLineBatches(itemCode, batches);
              });

              setCreateBatchModalOpen(false);
              setPendingData(null);
            }}
            lines={usePurchaseDocument.getState().lines}
          />

          <RequestDocumentGenerationModal
            open={approvalModalOpen}
            onClose={() => setApprovalModalOpen(false)}
            templates={approvalTemplates}
            onConfirm={async (remarksMap) => {
              if (pendingReApproval) {
                await runReopenApproval(Number(docNav.approvalRequestCode) || 0);
                setPendingReApproval(null);
                setPendingFinalData(null);
                setApprovalModalOpen(false);
                submitModeRef.current = "default";
                finishAndReset();
                return;
              }

              if (!pendingFinalData) return;

              const finalData = {
                ...(pendingFinalData as any),
                Comments: (pendingFinalData as any).Comments || "",
              } as T;

              const result = await onSubmit(finalData);
              setPendingFinalData(null);

              if (result && (result as any).IsDraft && (result as any).DocEntry) {
                const tpl = approvalTemplates[0];
                const remarks = tpl ? (remarksMap[tpl.Code] ?? "").trim() : "";
                if (remarks) {
                  try {
                    if (isCustomApprovalEngineResult(result)) {
                      const wddCode = (result as any).WddCode;
                      if (wddCode) {
                        await setWpInstanceRemarks(wddCode, remarks);
                      }
                    } else {
                      await submitApprovalRequest(0, {
                        TemplateCode: tpl?.Code,
                        ObjectEntry: Number((result as any).DocEntry),
                        ObjectType: DRAFT_OBJECT_TYPES[0],
                        IsDraft: "Y",
                        OriginatorID: user?.sapUserId,
                        Remarks: remarks,
                      });
                    }
                  } catch (err: any) {
                    toast.warning(
                      err?.response?.data?.Message ||
                        "Document was created, but the approval remarks could not be attached."
                    );
                  }
                }
              }

              submitModeRef.current = "default";
              await finishSubmit(finalData, result);
            }}
          />

          <FMSSelectionModal
            open={fmsSelectionOpen}
            onClose={() => setFmsSelectionOpen(false)}
            rows={fmsSelectionData.rows}
            columns={fmsSelectionData.columns}
            targetField={fmsSelectionData.targetField}
            onSelect={fmsSelectionData.onSelect}
          />
        </form>
        </UicEditOverlay>
      </FormProvider>
     </FmsProvider>
    </PurchaseDocContext.Provider>
  );
}
