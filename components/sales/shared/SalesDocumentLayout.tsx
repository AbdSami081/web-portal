"use client"
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { FieldValues, FormProvider, useForm, DefaultValues } from "react-hook-form";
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
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { DocumentConfig, getDocumentConfig } from "@/lib/config/sales/documentConfig";
import { SALES_HEADER_FIELDS, SALES_FOOTER_FIELDS } from "@/lib/config/documentFieldsConfig";
import { UicConfigProvider, useUicConfig, validateTemplateMandatoryFields } from "@/hooks/useDocumentTemplate";
import { UicEditOverlay } from "@/components/ui-customization/UicEditOverlay";
import { getUicTemplate, getUicTemplateUsers } from "@/api+/sap/uiCustomization/uiCustomizationService";
import { UIC_SALES_HEADER_DEFAULT_ORDER, UIC_SALES_HEADER_HOME } from "@/lib/config/uiCustomization/salesFieldMap";
import { uicDocumentKey } from "@/lib/config/uiCustomization/documentCatalog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { resolveDocNavParams, clearDocNavParams, stageDocNavParams } from "@/lib/docNavParams";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { DraftSplitButton } from "@/components/shared/DraftSplitButton";
import { DraftSubmitChoice } from "@/lib/draft/draftPreference";
import { toast } from "sonner";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { WithholdingTaxMenu } from "@/components/shared/withholdingTax/WithholdingTaxMenu";
import { WithholdingTaxTableModal } from "@/components/shared/withholdingTax/WithholdingTaxTableModal";
import { GenericModal } from "@/modals/GenericModal";
import { getQuotationByBP, getSalesOrderByBP, getSalesDeliveryByBP, getQuotationDocument, getSalesOrderDocument, getSalesDeliveryDocument, getARInvoiceByBP, getSalesReturnRequestByBP, getARInvoiceDocument, getSalesReturnRequestDocument } from "@/api+/sap/sales/salesService";
import { FilePlus2, Loader2, Keyboard, Circle, ChevronDown } from "lucide-react";
import { HeaderActionPortal } from "@/components/header-portal";
import { HeaderModalAction } from "@/components/header-modal-action";
import { KeyboardShortcutsContent } from "@/components/keyboard-shortcuts-content";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DocumentType, DRAFT_OBJECT_TYPES } from "@/types/master/DocumentType";
import { useUDFStore } from "@/stores/useUDFStore";
import { DocumentHeader } from "./DocumentHeader";
import { getFieldSettings, clientSettings } from "@/lib/config/Client/clientSettings";
import { UDFLayout } from "@/components/shared/UDFSheet";
import { SerialNumberSelectionDialog } from "@/modals/SerialNumberSelectionDialog";
import { BatchNumberSelectionDialog } from "@/modals/BatchNumberSelectionDialog";
import HeaderActions from "@/components/Custom/HeaderAction";
import { useDocumentRights, useGlobalRights } from "@/hooks/useDocumentRights";

import { planDocumentApproval, submitApprovalRequest, setWpInstanceRemarks, validateDraftChanged, interpretReApprovalResponse } from "@/api+/sap/Templates/approvalTemplate";
import { isCustomApprovalEngineResult } from "@/lib/approval/postSubmitApproval";
import { APPROVED_DOC_EDIT_BLOCKED_MSG, REJECTED_DOC_EDIT_BLOCKED_MSG } from "@/lib/approval/approvalCondition";
import { runReopenApproval } from "@/lib/approval/reopenApproval";
import { resolveApprovalHeaderBadges, mapAuthorizationStatus, isAuthorizationWithout, resolveLiveApprovalStatus, approvalFlagsFromStatus, resolveWorkflowHeaderBadges, isWpGeneratedStatus } from "@/lib/approval/approvalHeaderBadge";
import { finishDraftSubmitNavigation, isDraftModulePath } from "@/lib/draftNavigation";
import { WpDraftApprovalActions } from "@/components/approval/WpDraftApprovalActions";
import { useUserHasApprovalTemplate } from "@/hooks/useApprovalDocuments";
import { RequestDocumentGenerationModal } from "@/modals/RequestDocumentGenerationModal";
import { ApprovalTemplate } from "@/types/template.type";
import { patchDraftDocument } from "@/api+/sap/draft/draftService";
import { buildSalesDocumentPatchPayload } from "@/lib/sap/helpers/salesPayloadHelper";
import { hasDraftChanges } from "@/lib/approval/approvalChanges";
import { linesNeedSerialAllocation, linesNeedBatchAllocation } from "@/lib/sap/helpers/serialBatchHelper";
import { linesHaveInvalidPrice, linesHaveInvalidQuantity } from "@/lib/sap/helpers/priceValidationHelper";
import { isBranchMissing, isBranchInactive } from "@/lib/sap/helpers/branchValidationHelper";
import { openLinesForCopyFrom } from "@/lib/sap/helpers/copyFromQuantity";
import { sapObjectType } from "@/lib/config/referencedDocuments";
import { mergeLinesFromSourceDocuments, MergedCopyFromLine } from "@/lib/sap/helpers/copyFromMerge";
import { hydrateCopyFromBatchAllocations } from "@/lib/sap/helpers/copyFromBatchHydration";
import { resolveUserNames } from "@/lib/sap/helpers/userNameCache";
import { CopyFromLinesPickerModal } from "@/modals/CopyFromLinesPickerModal";
import { RelationshipMapView } from "@/components/shared/RelationshipMapView";
import { useRelationshipMapStore } from "@/stores/useRelationshipMapStore";
import { useFMS, FmsProvider } from "@/hooks/useFMS";
import FMSSelectionModal from "@/modals/FMSSelectionModal";
import { FmsKeyboardBridge } from "@/components/Custom/FmsKeyboardBridge";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";
import { isRouteAllowed } from "@/lib/menu-data";
import { useAuth } from "@/context/authContext";


const SalesDocContext = createContext<DocumentConfig | null>(null);

export const useSalesDocConfig = () => {
  const context = useContext(SalesDocContext);
  if (!context) throw new Error("useSalesDocConfig must be used within SalesDocumentLayout");
  return context;
};

export type FetchDocumentHandler = (docNum: string) => void | Promise<void>;
const HeaderFetchContext = createContext<React.MutableRefObject<FetchDocumentHandler | null> | null>(null);
export const useHeaderFetchRef = () => useContext(HeaderFetchContext);


interface SalesDocumentLayoutProps<T extends FieldValues> {
  schema: z.ZodType<T>;
  defaultValues: T;
  onSubmit: (data: T) => Promise<void | { DocEntry?: number; IsDraft?: boolean | string; [key: string]: any }>;
  onSaveDraft?: (data: T) => Promise<{ DraftEntry?: number; DocEntry?: number; DocNum?: number } | void>;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  docType: DocumentType;
  skipAutoReset?: boolean;
}

export function SalesDocumentLayout<T extends FieldValues>(props: SalesDocumentLayoutProps<T>) {
  return (
    <UicConfigProvider objType={props.docType}>
      <SalesDocumentLayoutInner {...props} />
    </UicConfigProvider>
  );
}

const SALES_FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [...SALES_HEADER_FIELDS, ...SALES_FOOTER_FIELDS].map((f) => [f.key, f.title])
);

function SalesDocumentLayoutInner<T extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  onSaveDraft,
  children,
  actions,
  docType,
  skipAutoReset = false,
}: SalesDocumentLayoutProps<T>) {

  const config = React.useMemo(() => getDocumentConfig(docType), [docType]);
  const { mandatoryKeys } = useUicConfig();
  const { allowedActions, menuId } = useDocumentRights(docType);
  const { allowedActions: globalAllowedActions } = useGlobalRights();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const docNav = resolveDocNavParams(searchParams, pathname);
  const headerBadges = useMemo(() => resolveApprovalHeaderBadges(docNav), [docNav]);

  const [badgeState, setBadgeState] = useState<"draft" | "approved" | null>(() => {
    const draftEntryParam = docNav.draftEntry;
    const docEntryParam = docNav.docEntry;

    if (draftEntryParam) return "draft";       
    if (docEntryParam) return "approved";
    return null;
  });

  const relMapStore = useRelationshipMapStore();

  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);

  React.useEffect(() => {
    fetchUdfDefinitions(docType, false, pathname);
  }, [docType, fetchUdfDefinitions, pathname]);

  React.useEffect(() => {
    useSalesDocument.getState().setIsDownPayment(!!config.isDownPayment);
  }, [config.isDownPayment]);

  const methods = useForm<T>({
    resolver: zodResolver(schema as any),
    defaultValues: defaultValues as DefaultValues<T>,
    mode: "onSubmit",
  });

  const { handleSubmit, reset, watch, setValue, formState: { isSubmitting, isDirty, errors } } = methods;
  const { reset: lineReset, customer, DocEntry, loadFromDocument, isCopying, setIsCopying, udfs: storeUdfs, lines, loadedDraftData } = useSalesDocument();

  const authStatus = watch("AuthorizationStatus" as any);
  const wpApprStatus = watch("U_WP_ApprStatus" as any);

  // Withholding Tax right-click menu, wrapped around the whole document (header +
  // items + footer) rather than just the header fields, so it fires anywhere on the
  // document per spec §2 ("document header area" meant broadly - confirmed with the
  // user that a narrower header-only wrap left most of the page unresponsive).
  const { SHandleWT, loaded: wtaxApprovalSettingsLoaded } = useApprovalSettings();
  const wtaxBpSubject = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const wtaxRowCount = useWithholdingTaxStore((s) => s.rows.length);
  const [wtaxTableOpen, setWtaxTableOpen] = useState(false);
  // Once a document's own WithholdingTaxDataCollection has been hydrated into rows,
  // keep the UI showing them regardless of the BP-liability fetch's timing - a document
  // that already carries saved WTax data should never have it silently hidden.
  const isWTaxUiEnabled =
    (wtaxApprovalSettingsLoaded && SHandleWT !== "tNO" && wtaxBpSubject === "boYES") ||
    wtaxRowCount > 0;
  const wtaxDocEntry = watch("DocEntry" as any);
  // AR Invoice/Credit Memo lock everything but Comments/Attachments once posted
  // (PostedDocumentUpdateDto) - the WTax table is view-only there on reopen.
  const isWTaxReadOnly =
    !!wtaxDocEntry &&
    Number(wtaxDocEntry) > 0 &&
    (docType === DocumentType.ARInvoice || docType === DocumentType.CreditMemo);
  const liveApproval = approvalFlagsFromStatus(
    resolveLiveApprovalStatus(docNav.approvalStatus, authStatus),
    !!docNav.draftEntry,
    !!docNav.approvalRequestCode
  );
  const wpGenerated = isWpGeneratedStatus(authStatus, wpApprStatus);
  const isApprovedDraft = !wpGenerated && liveApproval.isApprovedDraft;
  const isRejectedApproval = liveApproval.isRejectedApproval;
  const isPendingApproval = liveApproval.isPendingApproval;
  const authWithout = isAuthorizationWithout(authStatus);
  const authBadge = mapAuthorizationStatus(authStatus);
  const hasNavApproval = !!docNav.approvalStatus || !!docNav.approvalRequestCode;
  const approvalApplies = useUserHasApprovalTemplate(docType);
  const isPostedLoaded = Number(DocEntry) > 0 && !loadedDraftData && !docNav.draftEntry;
  const documentLoaded = Number(DocEntry) > 0 || !!loadedDraftData;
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

  useEffect(() => {
    console.log("[SQ draft/badge]", {
      docType,
      DocEntry,
      draftEntry: docNav.draftEntry,
      loadedDraft: !!loadedDraftData,
      authStatus,
      approvalApplies,
      hasNavApproval,
      isPostedLoaded,
      badgeState,
      draftBadgeVisible,
      statusBadge,
    });
  }, [docType, DocEntry, docNav.draftEntry, loadedDraftData, authStatus, approvalApplies, hasNavApproval, isPostedLoaded, badgeState, draftBadgeVisible, statusBadge]);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      const errorFields = Object.keys(errors).join(", ");
      toast.error(`Please fix validation errors in: ${errorFields}`);
    }
  }, [errors]);

  useEffect(() => {
    setValue("DocumentLines" as any, (lines || []) as any, {
      shouldValidate: false,
      shouldDirty: false,
    });
  }, [lines, setValue]);

  const docStatus = watch("DocStatus" as any);
  const docEntry = watch("DocEntry" as any);

  const isEditMode = docEntry && Number(docEntry) > 0;
  const normalizedStatus = docStatus?.toString().replace("bost_", "");
  const shouldHideSubmit = isEditMode && normalizedStatus === "Close";
  const router = useRouter();
  
  const [selectedCopyTo, setSelectedCopyTo] = useState<string>("");
  const [copyFromOpen, setCopyFromOpen] = useState(false);
  const [copyFromType, setCopyFromType] = useState<DocumentType | null>(null);
  const [copyFromData, setCopyFromData] = useState<any[]>([]);
  const [isLoadingCopyFrom, setIsLoadingCopyFrom] = useState(false);
  const [selectedCopyFrom, setSelectedCopyFrom] = useState<string>("");
  const [copyFromPickerOpen, setCopyFromPickerOpen] = useState(false);
  const [copyFromPickerLines, setCopyFromPickerLines] = useState<MergedCopyFromLine[]>([]);
  const [copyFromPickerHeaderDoc, setCopyFromPickerHeaderDoc] = useState<any>(null);
  const [isLoadingDocument, setIsLoadingDocument] = useState(false);
  const [isLoadingCopyTo, setIsLoadingCopyTo] = useState(false);
  const { user } = useAuth();

  const uicEditParam = searchParams.get("uicEdit");
  const uicTemplateCode = searchParams.get("uicTemplate");
  const isUicEditMode = uicEditParam === "1" && !!uicTemplateCode;
  const uicObjType = uicDocumentKey(pathname, docType);
  const [uicTemplateName, setUicTemplateName] = useState("");
  const [uicRightsUsers, setUicRightsUsers] = useState<{ code: string; name: string }[]>([]);

  React.useEffect(() => {
    if (!isUicEditMode || !uicTemplateCode) return;
    void getUicTemplate(uicTemplateCode).then((t) => setUicTemplateName(t?.Descr ?? uicTemplateCode));
    void getUicTemplateUsers(uicTemplateCode).then((rows) =>
      setUicRightsUsers(rows.map((r) => ({ code: r.UserCode, name: r.UserName ?? r.UserCode })))
    );
  }, [isUicEditMode, uicTemplateCode]);

  const exitUicEditMode = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("uicEdit");
    nextParams.delete("uicTemplate");
    const query = nextParams.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const [serialModalOpen, setSerialModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [pendingData, setPendingData] = useState<T | null>(null);
  const [pendingFinalData, setPendingFinalData] = useState<T | null>(null);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [approvalTemplates, setApprovalTemplates] = useState<ApprovalTemplate[]>([]);
  const [isCheckingApproval, setIsCheckingApproval] = useState(false);
  const [pendingReApproval, setPendingReApproval] = useState<{ draftId: number; docType: string | number } | null>(null);

  const [fmsSelectionOpen, setFmsSelectionOpen] = useState(false);
  const [fmsSelectionData, setFmsSelectionData] = useState<{
    rows: Record<string, unknown>[];
    columns: string[];
    targetField: string;
    onSelect: (val: string) => void;
  }>({ rows: [], columns: [], targetField: "", onSelect: () => {} });



const setFieldAccess = useSalesDocument(
  (state) => state.setFieldAccess
);
const fieldAccess = useSalesDocument((state) => state.fieldAccess);

useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);



  const fms = useFMS({
    docType,
    control: methods.control,
    setValue: methods.setValue,
    getValues: methods.getValues,
    getLines: () => useSalesDocument.getState().lines as any,
    onMultipleResults: (rows, columns, targetField, onSelect) => {
      setFmsSelectionData({ rows, columns, targetField, onSelect });
      setFmsSelectionOpen(true);
    },
  });

  const copyFromOptions = (() => {
    if (docType === DocumentType.Order) return [DocumentType.Quotation];
    if (docType === DocumentType.Delivery) return [DocumentType.Order, DocumentType.Quotation];
    if (docType === DocumentType.ARInvoice) return [DocumentType.Delivery, DocumentType.Order, DocumentType.Quotation];
    if (docType === DocumentType.DownPaymentRequest || docType === DocumentType.DownPaymentInvoice) {
      return [DocumentType.Order, DocumentType.Quotation];
    }
    if (docType === DocumentType.CreditMemo) return [DocumentType.ARInvoice, DocumentType.Delivery];
    if (docType === DocumentType.SalesReturn) return [DocumentType.ReturnRequest, DocumentType.Delivery];
    return [];
  })();

  const fetchCopyFromData = async (type: DocumentType) => {
    if (!customer?.CardCode) return;
    setIsLoadingCopyFrom(true);
    try {
      let data: any[] | null = [];
      if (type === DocumentType.Quotation) {
        data = await getQuotationByBP(customer.CardCode, 0, 20, documentMode);
      } else if (type === DocumentType.Order) {
        data = await getSalesOrderByBP(customer.CardCode, 0, 20, documentMode);
      } else if (type === DocumentType.Delivery) {
        data = await getSalesDeliveryByBP(customer.CardCode, 0, 20, documentMode);
      } else if (type === DocumentType.ARInvoice) {
        data = await getARInvoiceByBP(customer.CardCode, 0, 20, documentMode);
      } else if (type === DocumentType.ReturnRequest) {
        data = await getSalesReturnRequestByBP(customer.CardCode, 0, 20, documentMode);
      }
      setCopyFromData(await resolveUserNames(data || []));
      setCopyFromOpen(true);
    } catch (err) {
      toast.error("Failed to fetch documents");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const sourceLabelForCopyFromType = (type: DocumentType | null) =>
    type === DocumentType.Quotation ? 'Sales Quotation' :
    type === DocumentType.Order ? 'Sales Order' :
    type === DocumentType.Delivery ? 'Delivery' :
    type === DocumentType.ARInvoice ? 'A/R Invoice' :
    type === DocumentType.ReturnRequest ? 'Sales Return Request' : 'Document';

  const fetchSalesCopyFromDoc = async (type: DocumentType, docNum: any) => {
    // The picker above selects by DocNum (getSelectValue returns item.DocNum), so this
    // must resolve by DocNum only - DocEntry and DocNum are independent SAP series, and
    // defaulting to byEntry:true here would silently copy from the wrong document.
    if (type === DocumentType.Quotation) return getQuotationDocument(docNum, false);
    if (type === DocumentType.Order) return getSalesOrderDocument(docNum, false);
    if (type === DocumentType.Delivery) return getSalesDeliveryDocument(docNum, false);
    if (type === DocumentType.ARInvoice) return getARInvoiceDocument(docNum, false);
    if (type === DocumentType.ReturnRequest) return getSalesReturnRequestDocument(docNum, false);
    return null;
  };

  const handleCopyFromSelect = async (docNumOrNums: any) => {
    const docNums = Array.isArray(docNumOrNums) ? docNumOrNums : [docNumOrNums];
    if (docNums.length === 0 || !copyFromType) return;
    setIsLoadingDocument(true);
    try {
      const docs = (
        await Promise.all(docNums.map((docNum) => fetchSalesCopyFromDoc(copyFromType, docNum)))
      ).filter((doc) => !!doc);

      if (docs.length === 0) {
        toast.error("Failed to load document(s)");
        return;
      }

      const { lines, error, headerDoc } = mergeLinesFromSourceDocuments(
        docs.map((doc) => ({ doc, docType: copyFromType })),
        docs[0].DocType === "dDocument_Service",
        [{ label: "Customer", getValue: (doc) => doc.CardCode }]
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

  const handleCopyFromLinesConfirm = async (lines: MergedCopyFromLine[]) => {
    if (!copyFromPickerHeaderDoc || !copyFromType) return;
    const sourceLabel = sourceLabelForCopyFromType(copyFromType);
    const sourceDocNums = Array.from(new Set(lines.map((l) => l._sourceDocNum)));

    // Client-reported (2026-12-14): copying from a Delivery that already had
    // Batch Numbers selected made the new document ask for Batch again - the
    // Copy From GET doesn't reliably bring BatchNumbers/SerialNumbers along.
    // Fetch the source document(s)' real allocations and fill them in (trimmed
    // to each line's actual copied quantity) before loading the lines.
    const hydratedLines = await hydrateCopyFromBatchAllocations(lines, Number(copyFromType));

    loadFromDocument({ ...copyFromPickerHeaderDoc, DocumentLines: hydratedLines }, copyFromType);
    const existingComments = ((copyFromPickerHeaderDoc.Comments !== undefined && copyFromPickerHeaderDoc.Comments !== null) ? copyFromPickerHeaderDoc.Comments : (copyFromPickerHeaderDoc.comments || "")).trim();
    const copyFromText = `Copy From Based on ${sourceLabel} ${sourceDocNums.join(", ")}`;
    const updatedComments = existingComments ? `${existingComments}\n${copyFromText}` : copyFromText;
    useSalesDocument.getState().setComments(updatedComments);
    setValue("Comments" as any, updatedComments as any, { shouldDirty: true });
    toast.success(`Copied from ${sourceDocNums.length} ${sourceLabel}${sourceDocNums.length > 1 ? "s" : ""}`);
  };

  const lastDefaultValuesRef = React.useRef<string | null>(null);
  const headerFetchRef = React.useRef<FetchDocumentHandler | null>(null);
  const submitModeRef = React.useRef<"default" | "view">("default");
  const formRef = React.useRef<HTMLFormElement>(null);

  useEffect(() => {
    const state = useSalesDocument.getState();
    const defaultValuesKey = JSON.stringify(defaultValues ?? {});

    // defaultValues is a fresh object literal on every render of the page
    // component, so a plain [defaultValues] dependency re-fires this effect
    // on any unrelated re-render (e.g. fieldAccess/UDFs loading) after a
    // copy-to navigation - wiping the just-restored data back to blank
    // since isCopying has already flipped false by then. Compare by content
    // instead of identity so the reset/restore only runs once per real change.
    if (defaultValuesKey === lastDefaultValuesRef.current) {
      return;
    }
    lastDefaultValuesRef.current = defaultValuesKey;

    if (isCopying) {
      reset({
        ...defaultValues,
        CardCode: state.customer?.CardCode || "",
        CardName: state.customer?.CardName || "",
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
    } else if (!isDirty && !skipAutoReset) {
      ResetForm();
    }
  }, [defaultValues, isCopying, isDirty, skipAutoReset, reset, setIsCopying]);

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
      useSalesDocument.getState().setDiscountPercent(100);
      useSalesDocument.getState().setIsDownPayment(true);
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

  const handleNewDocumentClick = () => {
    ResetForm();
    setBadgeState(null);
    clearDocNavParams(router, pathname);
  };

  const isApprovalDraftContext =
    isApprovedDraft || isRejectedApproval || isPendingApproval || !!docNav.draftEntry;

  const getSubmitButtonText = () => {
    if (isCheckingApproval) return <Circle />;
    if (isSubmitting) return "Saving...";
    if (isLoadingDocument) return "Loading...";

    if (isApprovalDraftContext) return "Create";

    const normalizedStatus = docStatus?.toString().replace("bost_", "");
    if (isEditMode && normalizedStatus === "Open") return "Update";
    if (isEditMode) return "Update";

    return "Submit";
  };

  const getSubmitAndViewButtonText = () => {
    if (isApprovalDraftContext) return "Create & View";
    return isEditMode ? "Update & View" : "Submit & View";
  };

  const copyToOptions = (() => {
    if (docType === DocumentType.Quotation)
      return [DocumentType.Order, DocumentType.Delivery, DocumentType.ARInvoice, DocumentType.DownPaymentRequest, DocumentType.DownPaymentInvoice];

    if (docType === DocumentType.Order)
      return [DocumentType.Delivery, DocumentType.ARInvoice, DocumentType.DownPaymentRequest, DocumentType.DownPaymentInvoice];

    if (docType === DocumentType.Delivery)
      return [DocumentType.ARInvoice, DocumentType.SalesReturn];

    if (docType === DocumentType.ARInvoice)
      return [DocumentType.CreditMemo];

    if (docType === DocumentType.DownPaymentRequest)
      return [DocumentType.DownPaymentInvoice];

    if (docType === DocumentType.DownPaymentInvoice)
      return [DocumentType.ARInvoice];

    if (docType === DocumentType.ReturnRequest)
      return [DocumentType.SalesReturn];

    if (docType === DocumentType.SalesReturn)
      return [DocumentType.Delivery, DocumentType.CreditMemo];

    return [];
  })();

  const COPY_TO_ROUTES: Partial<Record<DocumentType, string>> = {
    [DocumentType.Order]: "/dashboard/sales/order",
    [DocumentType.Delivery]: "/dashboard/sales/delivery",
    [DocumentType.ARInvoice]: "/dashboard/sales/invoice",
    [DocumentType.DownPaymentRequest]: "/dashboard/sales/dp_request",
    [DocumentType.DownPaymentInvoice]: "/dashboard/sales/dp_invoice",
    [DocumentType.CreditMemo]: "/dashboard/sales/ar_creditmemo",
    [DocumentType.SalesReturn]: "/dashboard/sales/return",
  };

  const allowedCopyToOptions = copyToOptions.filter((dt) => {
    const route = COPY_TO_ROUTES[dt];
    return route ? isRouteAllowed(route, user?.allowedModules) : false;
  });

  const handleCopyClick = (selected?: string) => {
    const copyType = selected || selectedCopyTo;

    if (!DocEntry) {
      setSelectedCopyTo("");
      toast.error("Please save or select a document first!");
      return;
    }
    
    setIsLoadingCopyTo(true);
    clearDocNavParams();

    const state = useSalesDocument.getState();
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

    useSalesDocument.setState({ comments: updatedComments, lines: stampedLines as any });

    if (copyType === DocumentType.Order.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/order");
    } else if (copyType === DocumentType.Delivery.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/delivery");
    } else if (copyType === DocumentType.ARInvoice.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/invoice");
    } else if (copyType === DocumentType.DownPaymentRequest.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/dp_request");
    } else if (copyType === DocumentType.DownPaymentInvoice.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/dp_invoice");
    } else if (copyType === DocumentType.CreditMemo.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/ar_creditmemo");
    } else if (copyType === DocumentType.SalesReturn.toString()) {
      setIsCopying(true);
      router.push("/dashboard/sales/return");
    } else {
      toast.info("Copy to this document type is not implemented yet.");
    }
  };
const documentMode = useSalesDocument(
  (state) => state.documentMode
);


  return (
    <SalesDocContext.Provider value={config}>
     <FmsProvider value={fms}>
      <FormProvider {...methods}>
        <FmsKeyboardBridge />
        <FieldNameInspector allowedActions={allowedActions} />
        <UicEditOverlay
          enabled={isUicEditMode}
          templateName={uicTemplateName}
          tmplCode={uicTemplateCode}
          objType={uicObjType}
          defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER}
          fieldLabels={SALES_FIELD_LABELS}
          home={UIC_SALES_HEADER_HOME}
          rightsUsers={uicRightsUsers}
          onExit={exitUicEditMode}
        >
        <form
          ref={formRef}
          onSubmit={handleSubmit(async (data) => {
          if (isUicEditMode) return;

          const state = useSalesDocument.getState();
          const isServiceDoc = state.documentMode === "service";
          const finalData = {
            ...data,
            DocType: isServiceDoc ? "dDocument_Service" : "dDocument_Items",
            ItemType: isServiceDoc ? "dit_Service" : "dit_Item",
            documentMode: state.documentMode,
            DocTotal: state.DocTotal,
            TotalBeforeDiscount: state.TotalBeforeDiscount,
            DocumentLines: state.lines.map((line) =>
              isServiceDoc
                ? {
                    ...line,
                    Quantity: undefined,
                    LineTotal: Number(line.LineTotal) || 0,
                    UnitPrice: Number(line.LineTotal) || Number(line.Price) || 0,
                    ItemType: "dit_Service",
                  }
                : { ...line, ItemType: "dit_Item" }
            ),
          } as unknown as T;

          const missingMandatoryFields = validateTemplateMandatoryFields(
            mandatoryKeys,
            finalData as unknown as Record<string, unknown>,
            SALES_FIELD_LABELS
          );
          if (missingMandatoryFields.length > 0) {
            toast.error(`Please fill in the required field(s): ${missingMandatoryFields.join(", ")}`);
            return;
          }

          console.log("[SQ submit] start", {
            docType,
            draftEntry: docNav.draftEntry,
            approvalRequestCode: docNav.approvalRequestCode,
            isApprovedDraft,
            isRejectedApproval,
            isPendingApproval,
            approvalApplies,
            authStatus,
          });

          if (linesHaveInvalidQuantity(state.lines) && documentMode == "items") {
            toast.info("One or more items have a quantity of 0 or less. Please set a valid quantity before submitting.");
            return;
          }
          if (
            linesHaveInvalidPrice(state.lines) &&
            documentMode == "items" &&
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

          const isSerialBatchDocument = [
            DocumentType.Delivery,
            DocumentType.ARInvoice,
            DocumentType.SalesReturn,
            DocumentType.Return,
            DocumentType.CreditMemo,
            DocumentType.ARCreditMemo,
          ].includes(docType);

          if (isSerialBatchDocument && linesNeedSerialAllocation(state.lines)) {
            setPendingData(finalData);
            setSerialModalOpen(true);
            return;
          }

          if (isSerialBatchDocument && linesNeedBatchAllocation(state.lines)) {
            setPendingData(finalData);
            setBatchModalOpen(true);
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
            const approvedChanged = hasDraftChanges(state.loadedDraftData, state.lines, finalData);
            const confirmedUnchanged = approvedChanged
              ? false
              : !(await validateDraftChanged(Number(docNav.draftEntry), state.lines, finalData));
            console.log("[SQ submit] approved-draft branch", { approvedChanged, confirmedUnchanged });
            if (confirmedUnchanged) {
              try {
                const result = await onSubmit(finalData);
                await finishSubmit(finalData, result);
                setBadgeState(null);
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

          const currentUserId = user?.sapUserId;
          if (currentUserId) {
            setIsCheckingApproval(true);
            try {
              const activeTemplates = await planDocumentApproval(
                currentUserId,
                docType,
                finalData as unknown as Record<string, unknown>
              );
              console.log("[SQ submit] new-doc approval check", { templatesFound: activeTemplates?.length ?? 0 });
              if (activeTemplates && activeTemplates.length > 0) {
                setApprovalTemplates(activeTemplates);
                setPendingReApproval(null);
                setPendingFinalData(finalData);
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
            const result = await onSubmit(finalData);
            await finishSubmit(finalData, result);
          } catch (error) {
            console.error("Submit Error:", error);
          }
        })}
          className="flex flex-col min-h-screen bg-background"
        >

          <HeaderActionPortal>
            <HeaderActions
              DocEntry={DocEntry}
              objectCode={docType}
              reset={reset}
              defaultValues={defaultValues}
              resetStore={handleNewDocumentClick}
              allowedActions={allowedActions}
              menuId={menuId ?? undefined}
            />
          </HeaderActionPortal>

          <div className="flex justify-between items-center px-6 py-3 border-b bg-muted shrink-0">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold flex items-center gap-2">
                {config.title}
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
            {actions && <div>{actions}</div>}
          </div>

          <div className="flex flex-col min-h-0 overflow-hidden px-6 py-4 flex-1">
            {relMapStore.isOpen ? (
              <RelationshipMapView
                docType={relMapStore.docType || docType}
                docEntry={relMapStore.docEntry || DocEntry}
                docNum={relMapStore.docNum || (watch as any)("DocNum")}
                menuId={relMapStore.menuId}
                onClose={relMapStore.closeMap}
              />
            ) : (
              <HeaderFetchContext.Provider value={headerFetchRef}>
                <WithholdingTaxMenu enabled={isWTaxUiEnabled} onOpenTable={() => setWtaxTableOpen(true)}>
                  <div>{children}</div>
                </WithholdingTaxMenu>
              </HeaderFetchContext.Provider>
            )}
          </div>

          <WithholdingTaxTableModal
            open={wtaxTableOpen}
            onClose={() => setWtaxTableOpen(false)}
            postingDate={watch("DocDate" as any)}
            lines={lines}
            readOnly={isWTaxReadOnly}
          />

          {!shouldHideSubmit && !relMapStore.isOpen && (
            <div className="border-t px-6 py-4 flex items-center justify-end bg-white shadow-md gap-4 shrink-0">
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
                    className="w-[180px] h-9 bg-black text-white hover:bg-zinc-800 focus:ring-0"
                    disabled={isLoadingCopyTo}
                  >
                    <div className="flex items-center gap-2">
                      {isLoadingCopyTo && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                      <SelectValue placeholder="Copy To" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {allowedCopyToOptions.includes(DocumentType.Order) && (
                        <SelectItem value={DocumentType.Order.toString()}>
                          Sales Order
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.Delivery) && (
                        <SelectItem value={DocumentType.Delivery.toString()}>
                          Delivery
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.ARInvoice) && (
                        <SelectItem value={DocumentType.ARInvoice.toString()}>
                          AR Invoice
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.DownPaymentRequest) && (
                        <SelectItem value={DocumentType.DownPaymentRequest.toString()}>
                          A/R Down Payment Request
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.DownPaymentInvoice) && (
                        <SelectItem value={DocumentType.DownPaymentInvoice.toString()}>
                          A/R Down Payment Invoice
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.CreditMemo) && (
                        <SelectItem value={DocumentType.CreditMemo.toString()}>
                          A/R Credit Memo
                        </SelectItem>
                      )}
                      {allowedCopyToOptions.includes(DocumentType.SalesReturn) && (
                        <SelectItem value={DocumentType.SalesReturn.toString()}>
                          Sales Return
                        </SelectItem>
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                )}

                {getFieldSettings(docType, "headerFieds", "CopyFrom").visible !== false && (
                <Select
                  value={selectedCopyFrom}
                  disabled={!customer?.CardCode || copyFromOptions.length === 0 || isLoadingDocument || isLoadingCopyFrom}
                  onValueChange={(value) => {
                    const type = parseInt(value) as DocumentType;
                    setCopyFromType(type);
                    fetchCopyFromData(type);
                    setTimeout(() => setSelectedCopyFrom(""), 0);
                  }}
                >
                  <SelectTrigger
                    className="w-[180px] h-9 bg-black text-white hover:bg-zinc-800 focus:ring-0"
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
                          {type === DocumentType.Quotation ? "Sales Quotation" :
                            type === DocumentType.Order ? "Sales Order" :
                              type === DocumentType.Delivery ? "Delivery" :
                                type === DocumentType.ARInvoice ? "A/R Invoice" :
                                  type === DocumentType.ReturnRequest ? "Sales Return Request" : ""}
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
                    className="min-w-[100px]"
                  >
                    {getSubmitButtonText()}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        disabled={isSubmitting || isLoadingDocument || (isEditMode && normalizedStatus === "Close")}
                        className="px-2"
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
            title={`Select ${copyFromType === DocumentType.Quotation ? 'Quotation' : copyFromType === DocumentType.Order ? 'Order' : 'Delivery'}`}
            open={copyFromOpen}
            multiple={clientSettings.multiSelectCopyFromEnabled}
            onClose={() => setCopyFromOpen(false)}
            onSelect={handleCopyFromSelect}
            data={copyFromData}
            columns={[
              { key: "DocNum", label: "Doc Num" },
              { key: "CardName", label: "Customer Name" },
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
              const state = useSalesDocument.getState();

              if (selections.serials) {
                Object.entries(selections.serials).forEach(([itemCode, serials]) => {
                  state.setLineSerials(itemCode, serials);
                });
              }

              const updatedLines = useSalesDocument.getState().lines;
              setSerialModalOpen(false);

              if (linesNeedBatchAllocation(updatedLines)) {
                setBatchModalOpen(true);
                return;
              }

              setPendingData(null);
            }}
            lines={useSalesDocument.getState().lines}
          />

          <BatchNumberSelectionDialog
            open={batchModalOpen}
            onClose={() => {
              setBatchModalOpen(false);
              setPendingData(null);
            }}
            onConfirm={async (selections) => {
              const state = useSalesDocument.getState();

              if (selections.batches) {
                Object.entries(selections.batches).forEach(([itemCode, batches]) => {
                  state.setLineBatches(itemCode, batches);
                });
              }

              setBatchModalOpen(false);
              setPendingData(null);
            }}
            lines={useSalesDocument.getState().lines}
          />

          <RequestDocumentGenerationModal
            open={approvalModalOpen}
            onClose={() => setApprovalModalOpen(false)}
            templates={approvalTemplates}
            onConfirm={async (remarksMap) => {
             console.log("[SQ approval] modal confirm", {
               pendingReApproval,
               approvalRequestCode: docNav.approvalRequestCode,
               hasPendingFinalData: !!pendingFinalData,
               templates: approvalTemplates.map((t) => ({ Code: t.Code, Name: t.Name })),
               remarksMap,
             });
             if (pendingReApproval) {
                console.log("[SQ approval] re-opening existing approval request", Number(docNav.approvalRequestCode) || 0);
                await runReopenApproval(Number(docNav.approvalRequestCode) || 0);
                setPendingReApproval(null);
                setPendingFinalData(null);
                setApprovalModalOpen(false);
                submitModeRef.current = "default";
                finishAndReset();
                setBadgeState(null);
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
              finishAndReset();
              setBadgeState(null);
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
    </SalesDocContext.Provider>
  );
}
