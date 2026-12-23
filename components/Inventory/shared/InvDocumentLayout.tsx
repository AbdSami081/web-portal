"use client"
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { FieldValues, FormProvider, useForm, DefaultValues, SubmitErrorHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { DocumentConfig, getDocumentConfig } from "@/lib/config/inventory/documentConfig";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { useShallow } from "zustand/react/shallow";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { resolveDocNavParams, clearDocNavParams, stageDocNavParams } from "@/lib/docNavParams";
import { DraftSplitButton } from "@/components/shared/DraftSplitButton";
import { DraftSubmitChoice } from "@/lib/draft/draftPreference";
import { toast } from "sonner";
import { GenericModal } from "@/modals/GenericModal";
import { getInventoryTransferRequest, getInventoryTransferRequestList } from "@/api+/sap/inventory/inventoryService";
import { resolveUserNames } from "@/lib/sap/helpers/userNameCache";
import { FilePlus2, Loader2, Keyboard } from "lucide-react";
import { HeaderActionPortal } from "@/components/header-portal";
import { HeaderModalAction } from "@/components/header-modal-action";
import { KeyboardShortcutsContent } from "@/components/keyboard-shortcuts-content";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  INVENTORY_GOOD_ISSUE_HEADER_FIELDS,
  INVENTORY_TRANSFER_HEADER_FIELDS,
  INVENTORY_GOOD_RECEIPT_HEADER_FIELDS,
  INVENTORY_FOOTER_FIELDS,
} from "@/lib/config/documentFieldsConfig";
import { UicConfigProvider, useUicConfig, validateTemplateMandatoryFields } from "@/hooks/useDocumentTemplate";
import { UicEditOverlay } from "@/components/ui-customization/UicEditOverlay";
import { useUicPageEdit } from "@/hooks/useUicPageEdit";
import { DocumentType, DRAFT_OBJECT_TYPES } from "@/types/master/DocumentType";
import { clientSettings } from "@/lib/config/Client/clientSettings";
import { useUDFStore } from "@/stores/useUDFStore";
import { UDFLayout } from "@/components/shared/UDFSheet";
import HeaderActions from "@/components/Custom/HeaderAction";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { useAuth } from "@/context/authContext";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";
import { isRouteAllowed } from "@/lib/menu-data";
import { planDocumentApproval, submitApprovalRequest, validateDraftChanged, interpretReApprovalResponse } from "@/api+/sap/Templates/approvalTemplate";
import { APPROVED_DOC_EDIT_BLOCKED_MSG, REJECTED_DOC_EDIT_BLOCKED_MSG } from "@/lib/approval/approvalCondition";
import { runReopenApproval } from "@/lib/approval/reopenApproval";
import { resolveApprovalHeaderBadges, mapAuthorizationStatus, isAuthorizationWithout, resolveLiveApprovalStatus, approvalFlagsFromStatus, resolveWorkflowHeaderBadges, isWpGeneratedStatus } from "@/lib/approval/approvalHeaderBadge";
import { finishDraftSubmitNavigation } from "@/lib/draftNavigation";
import { WpDraftApprovalActions } from "@/components/approval/WpDraftApprovalActions";
import { useUserHasApprovalTemplate } from "@/hooks/useApprovalDocuments";
import { RequestDocumentGenerationModal } from "@/modals/RequestDocumentGenerationModal";
import { ApprovalTemplate } from "@/types/template.type";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { patchDraftDocument } from "@/api+/sap/draft/draftService";
import {
  buildInventoryTransferRequestPatchPayload,
  buildInventoryTransferPatchPayload,
  buildGoodIssuePatchPayload,
} from "@/lib/sap/helpers/inventoryPayloadHelper";
import { hasDraftChanges } from "@/lib/approval/approvalChanges";
import { linesNeedSerialAllocation, linesNeedBatchAllocation } from "@/lib/sap/helpers/serialBatchHelper";
import { isBranchMissing, isBranchInactive } from "@/lib/sap/helpers/branchValidationHelper";
import { linesHaveInvalidQuantity } from "@/lib/sap/helpers/priceValidationHelper";
import { openLinesForCopyFrom } from "@/lib/sap/helpers/copyFromQuantity";
import { mergeLinesFromSourceDocuments, MergedCopyFromLine } from "@/lib/sap/helpers/copyFromMerge";
import { CopyFromLinesPickerModal } from "@/modals/CopyFromLinesPickerModal";
import { RelationshipMapView } from "@/components/shared/RelationshipMapView";
import { useRelationshipMapStore } from "@/stores/useRelationshipMapStore";
import { useFMS, FmsProvider } from "@/hooks/useFMS";
import { FmsKeyboardBridge } from "@/components/Custom/FmsKeyboardBridge";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import FMSSelectionModal from "@/modals/FMSSelectionModal";

const InvDocContext = createContext<DocumentConfig | null>(null);

function buildInvDraftPayload(
  docType: DocumentType,
  data: any,
  state: { lines: any[]; fromWarehouse?: string; toWarehouse?: string }
): Record<string, any> {
  switch (docType) {
    case DocumentType.InvTransferReq:
      return buildInventoryTransferRequestPatchPayload({
        data,
        lines: state.lines,
        fromWarehouse: state.fromWarehouse,
        toWarehouse: state.toWarehouse,
      });
    case DocumentType.InvTransfer:
      return buildInventoryTransferPatchPayload({
        data,
        lines: state.lines,
        fromWarehouse: state.fromWarehouse,
        toWarehouse: state.toWarehouse,
      });
    case DocumentType.GoodIssue:
      return buildGoodIssuePatchPayload({ data, lines: state.lines });
    default:
      return {
        Comments: data?.Comments || "",
        JournalMemo: data?.JournalMemo || "",
        DocumentLines: state.lines.map((line: any) => ({
          ItemCode: line.ItemCode,
          Quantity: Number(line.Quantity) || 0,
          WarehouseCode: line.WhsCode || "",
        })),
      };
  }
}

export const useInvDocConfig = () => {
  const context = useContext(InvDocContext);
  if (!context) throw new Error("useInvDocConfig must be used within InvDocumentLayout");
  return context;
};

interface InvDocumentLayoutProps<T extends FieldValues> {
  schema: z.ZodType<T>;
  defaultValues: T;
  onSubmit: (data: T) => Promise<void>;
  onSaveDraft?: (data: T) => Promise<{ DraftEntry?: number; DocEntry?: number; DocNum?: number } | void>;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  docType: DocumentType;
  skipAutoReset?: boolean;
}

export function InvDocumentLayout<T extends FieldValues>(props: InvDocumentLayoutProps<T>) {
  return (
    <UicConfigProvider objType={props.docType}>
      <InvDocumentLayoutInner {...props} />
    </UicConfigProvider>
  );
}

const INVENTORY_FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [
    ...INVENTORY_GOOD_ISSUE_HEADER_FIELDS,
    ...INVENTORY_TRANSFER_HEADER_FIELDS,
    ...INVENTORY_GOOD_RECEIPT_HEADER_FIELDS,
    ...INVENTORY_FOOTER_FIELDS,
  ].map((f) => [f.key, f.title])
);

const INVENTORY_EDIT_ORDER: Record<string, number> = Object.fromEntries(
  Object.keys(INVENTORY_FIELD_LABELS).map((key, index) => [key, (index + 1) * 10])
);

function InvDocumentLayoutInner<T extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  onSaveDraft,
  children,
  actions,
  docType,
  skipAutoReset = false,
}: InvDocumentLayoutProps<T>) {
  const { mandatoryKeys } = useUicConfig();

  const config = useMemo(() => getDocumentConfig(docType), [docType]);
  const { allowedActions, menuId } = useDocumentRights(docType);
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const uicEdit = useUicPageEdit(docType);
  const docNav = resolveDocNavParams(searchParams, pathname);
  const headerBadges = useMemo(() => resolveApprovalHeaderBadges(docNav), [docNav]);

  const [badgeState, setBadgeState] = useState<"draft" | "approved" | null>(() => {
    const draftEntryParam = docNav.draftEntry;
    const docEntryParam = docNav.docEntry;
    const isDraft = Boolean(draftEntryParam) && (docNav.draft ?? searchParams.get("draft")) === "1";

    if (isDraft) return "draft";
    if (docEntryParam) return "approved";
    return null;
  });
  const relMapStore = useRelationshipMapStore();
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);

  useEffect(() => {
    fetchUdfDefinitions(docType);
  }, [docType, fetchUdfDefinitions]);

  const methods = useForm<T>({
    resolver: zodResolver(schema as any),
    defaultValues: defaultValues as DefaultValues<T>,
    mode: "onSubmit",
  });

  const { handleSubmit, reset, setValue, formState: { isSubmitting } } = methods;
  const { reset: resetStore, DocEntry, loadFromDocument, setIsCopyingTo } = useInventoryDocument(
    useShallow(state => ({
      reset: state.reset,
      DocEntry: state.DocEntry,
      loadFromDocument: state.loadFromDocument,
      setIsCopyingTo: state.setIsCopyingTo,
    }))
  );

  const resetFormAndNav = () => {
    reset(defaultValues as any);
    resetStore();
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
      resetFormAndNav();
    } catch (err) {
      toast.error(getSapErrorMessage(err) || "Failed to save draft.");
    } finally {
      setIsSavingDraft(false);
    }
  };
  const store = useInventoryDocument(
    useShallow(state => ({
      customer: state.customer,
      fromWarehouse: state.fromWarehouse,
      toWarehouse: state.toWarehouse,
      comments: state.comments,
      journalMemo: state.journalMemo,
      docDate: state.docDate,
      lines: state.lines,
      DocEntry: state.DocEntry,
      DocNum: state.DocNum,
      docStatus: state.docStatus,
      udfs: state.udfs,
      loadedDraftData: state.loadedDraftData,
    }))
  );

  const authStatus = methods.watch("AuthorizationStatus" as any);
  const wpApprStatus = methods.watch("U_WP_ApprStatus" as any);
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
  const isPostedLoaded = Number(store.DocEntry) > 0 && !store.loadedDraftData && !docNav.draftEntry;
  const documentLoaded = Number(store.DocEntry) > 0 || !!store.loadedDraftData;
  const { draftBadgeVisible, statusBadge } = resolveWorkflowHeaderBadges({
    authWithout,
    documentLoaded,
    authBadge,
    headerBadges,
    wpApprStatus,
    authorizationStatus: authStatus,
    approvalApplies,
    hasNavApproval,
    loadedDraftData: store.loadedDraftData,
    isPostedLoaded,
  });

  const [isSaving, setIsSaving] = useState(false);
  const { user } = useAuth();
  const setFieldAccess = useInventoryDocument((state) => state.setFieldAccess);
  const fieldAccess = useInventoryDocument((state) => state.fieldAccess);
  useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);
  const [approvalTemplates, setApprovalTemplates] = useState<ApprovalTemplate[]>([]);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [pendingFinalData, setPendingFinalData] = useState<T | null>(null);
  const [isCheckingApproval, setIsCheckingApproval] = useState(false);
  const [pendingReApproval, setPendingReApproval] = useState<{ draftId: number; docType: string | number } | null>(null);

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
    getLines: () => useInventoryDocument.getState().lines as any,
    onMultipleResults: (rows, columns, targetField, onSelect) => {
      setFmsSelectionData({ rows, columns, targetField, onSelect });
      setFmsSelectionOpen(true);
    },
  });

  const previousDocTypeRef = React.useRef<DocumentType | null>(null);

  const isInitialMount = React.useRef(true);

  useEffect(() => {
    const state = useInventoryDocument.getState();

    if (state.isCopyingTo) {
      isInitialMount.current = false;
      previousDocTypeRef.current = docType;
      clearDocNavParams();

      reset({
        ...defaultValues,
        CardCode: state.customer?.CardCode || "",
        CardName: state.customer?.CardName || "",
        FromWarehouse: state.fromWarehouse || "",
        ToWarehouse: state.toWarehouse || "",
        Comments: state.comments || "",
        JournalMemo: state.journalMemo || "",
        TaxDate: state.docDate || new Date().toISOString().split("T")[0],
        DocDate: state.docDate || new Date().toISOString().split("T")[0],
        DocDueDate: state.docDate || new Date().toISOString().split("T")[0],
        DocumentLines: state.lines || [],
        DocNum: 0,
        DocEntry: 0,
        ...state.udfs,
      } as any);

      useInventoryDocument.setState({ isCopyingTo: false });
      return;
    }

    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (!skipAutoReset) {
        const hasUrlParams =
          searchParams.get("docEntry") ||
          searchParams.get("draftEntry") ||
          searchParams.get("draft");
        if (!hasUrlParams) {
          clearDocNavParams();
          resetStore();
          reset(defaultValues as any);
        }
      }
    } else {
      const didDocTypeChange = previousDocTypeRef.current !== null && previousDocTypeRef.current !== docType;
      if (didDocTypeChange && !skipAutoReset) {
        resetStore();
        reset(defaultValues as any);
      }
    }

    previousDocTypeRef.current = docType;
  }, [docType, resetStore, reset, defaultValues, skipAutoReset, searchParams]);


  const [selectedCopyFrom, setSelectedCopyFrom] = useState<string>("");
  const [selectedCopyTo] = useState<string>("");
  const [copyFromOpen, setCopyFromOpen] = useState(false);
  const [itrData, setItrData] = useState<any[]>([]);
  const [isLoadingCopyFrom, setIsLoadingCopyFrom] = useState(false);
  const [isLoadingCopyTo, setIsLoadingCopyTo] = useState(false);
  const PAGE_SIZE = 20;
  const [itrSkip, setItrSkip] = useState(0);
  const itrSkipRef = React.useRef(0);  // ref to avoid stale closure in handleLoadMoreITR
  const [itrHasMore, setItrHasMore] = useState(false);
  const [itrSearch, setItrSearch] = useState("");
  const itrSearchRef = React.useRef("");
  const [copyFromPickerOpen, setCopyFromPickerOpen] = useState(false);
  const [copyFromPickerLines, setCopyFromPickerLines] = useState<MergedCopyFromLine[]>([]);
  const [copyFromPickerHeaderDoc, setCopyFromPickerHeaderDoc] = useState<any>(null);

  const handleCopyTo = (selected: string) => {
    if (!DocEntry || DocEntry === 0) {
      toast.error("Please search or select a document first!");
      return;
    }

    if (selected === DocumentType.InvTransfer.toString()) {
      const state = useInventoryDocument.getState();

      const openLines = openLinesForCopyFrom(state.lines as any[]);
      if (state.lines.length > 0 && openLines.length === 0) {
        toast.warning("This document has no remaining open quantity to copy.");
        return;
      }

      const copiedLines = openLines.map((line: any, idx: number) => ({
        ...line,
        BaseType: docType,
        BaseEntry: DocEntry,
        BaseLine: line.LineNum ?? idx,
      }));

      const existingComments = (state.comments || "").trim();
      const copyToText = `Copy To Based on Inventory Transfer Request ${state.DocNum}`;
      const updatedComments = existingComments ? `${existingComments}\n${copyToText}` : copyToText;

      useInventoryDocument.setState({
        lines: copiedLines,
        fromWarehouse: copiedLines[0]?.FromWhsCode || state.fromWarehouse || "",
        toWarehouse: copiedLines[0]?.WhsCode || state.toWarehouse || "",
        comments: updatedComments,
        journalMemo: "",
        DocEntry: 0,
        DocNum: 0,
        docDate: new Date().toISOString().split("T")[0],
        customer: state.customer,
        isCopyingTo: true,
      });

      clearDocNavParams();
      router.push("/dashboard/inventory/transfer");
    } else {
      toast.info("Copy to this document type is not implemented yet.");
    }
  };

  const handleCopyFrom = async (type: string) => {
    if (parseInt(type) !== DocumentType.InvTransferReq) return;
    setIsLoadingCopyFrom(true);
    setItrSkip(0);
    itrSkipRef.current = 0;
    itrSearchRef.current = "";
    setItrSearch("");
    try {
      const result = await getInventoryTransferRequestList(0, PAGE_SIZE, "");
      const filterdData = result.value.filter((d: any) => d.FromWarehouse == store.fromWarehouse);
      setItrData(await resolveUserNames(filterdData));
      setItrHasMore(result.hasMore);
      setCopyFromOpen(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch ITR list.");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const handleLoadMoreITR = async () => {
    if (isLoadingCopyFrom) return;
    const nextSkip = itrSkipRef.current + PAGE_SIZE;
    setIsLoadingCopyFrom(true);
    try {
      const result = await getInventoryTransferRequestList(nextSkip, PAGE_SIZE, itrSearchRef.current);
      const resolvedPage = await resolveUserNames(result.value);
      setItrData(prev => {
        const existingDocNums = new Set(prev.map((d: any) => d.DocNum));
        const unique = resolvedPage.filter((d: any) => !existingDocNums.has(d.DocNum));
        return [...prev, ...unique];
      });
      itrSkipRef.current = nextSkip;
      setItrSkip(nextSkip);
      setItrHasMore(result.hasMore);
    } catch (err: any) {
      toast.error(err.message || "Failed to load more.");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const handleItrSearch = async (value: string) => {
    itrSearchRef.current = value;
    setItrSearch(value);
    itrSkipRef.current = 0;
    setItrSkip(0);
    setIsLoadingCopyFrom(true);
    try {
      const result = await getInventoryTransferRequestList(0, PAGE_SIZE, value);
      setItrData(await resolveUserNames(result.value));
      setItrHasMore(result.hasMore);
    } catch (err: any) {
      toast.error(err.message || "Failed to search.");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const handleSelectITR = async (docNums: any) => {
    const nums = Array.isArray(docNums) ? docNums : [docNums];
    if (nums.length === 0) return;

    setIsLoadingCopyFrom(true);
    try {
      const docs = (
        await Promise.all(
          nums.map(async (num: any) => {
            const doc = await getInventoryTransferRequest(num, false);
            if (!doc) return null;
            return {
              ...doc,
              DocumentLines: doc.DocumentLines || doc.StockTransferLines || doc.InventoryTransferLines || [],
            };
          })
        )
      ).filter((doc) => !!doc);

      if (docs.length === 0) {
        toast.error("Failed to load document(s)");
        return;
      }

      const { lines, error, headerDoc } = mergeLinesFromSourceDocuments(
        docs.map((doc) => ({ doc, docType: DocumentType.InvTransferReq })),
        false,
        [
          { label: "From Warehouse", getValue: (doc) => doc.FromWarehouse },
          { label: "To Warehouse", getValue: (doc) => doc.ToWarehouse },
        ]
      );

      if (error) {
        toast.error(error);
        return;
      }
      if (lines.length === 0) {
        toast.warning("Selected document(s) have no open lines to copy.");
        return;
      }

      setCopyFromPickerLines(lines);
      setCopyFromPickerHeaderDoc(headerDoc);
      setCopyFromPickerOpen(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to load ITR details.");
    } finally {
      setIsLoadingCopyFrom(false);
    }
  };

  const handleCopyFromLinesConfirm = (lines: MergedCopyFromLine[]) => {
    if (!copyFromPickerHeaderDoc) return;
    const sourceDocNums = Array.from(new Set(lines.map((l) => l._sourceDocNum)));
    const fromWhs = copyFromPickerHeaderDoc.FromWarehouse || lines[0]?.FromWhsCode || "";
    const toWhs = copyFromPickerHeaderDoc.ToWarehouse || lines[0]?.WhsCode || "";

    setValue("DocEntry" as any, 0 as any);
    setValue("DocNum" as any, 0 as any);

    loadFromDocument({ ...copyFromPickerHeaderDoc, DocumentLines: lines }, DocumentType.InvTransferReq, true);
    setValue("FromWarehouse" as any, fromWhs as any);
    setValue("ToWarehouse" as any, toWhs as any);
    if (copyFromPickerHeaderDoc.CardCode) {
      setValue("CardCode" as any, copyFromPickerHeaderDoc.CardCode as any);
      setValue("CardName" as any, (copyFromPickerHeaderDoc.CardName || "") as any);
    }
    const existingComments = ((copyFromPickerHeaderDoc?.Comments !== undefined && copyFromPickerHeaderDoc?.Comments !== null) ? copyFromPickerHeaderDoc.Comments : (copyFromPickerHeaderDoc?.comments || "")).trim();
    const copyFromText = `Copy From Based on Inventory Transfer Request ${sourceDocNums.join(", ")}`;
    const updatedComments = existingComments ? `${existingComments}\n${copyFromText}` : copyFromText;
    useInventoryDocument.setState({ comments: updatedComments });
    setValue("Comments" as any, updatedComments as any, { shouldDirty: true });
    toast.success(`Copied from ${sourceDocNums.length} ITR(s)`);
  };

  const canCopyTo =
    docType === DocumentType.InvTransferReq &&
    isRouteAllowed("/dashboard/inventory/transfer", user?.allowedModules);
  const canCopyFrom = docType === DocumentType.InvTransfer;
  const isEditMode = Boolean(DocEntry && DocEntry > 0);
  const isClosed = (store.docStatus || "").toLowerCase() === "bost_close" || (store.docStatus || "").toLowerCase() === "close";
  const isApprovalDraftContext =
    isApprovedDraft || isRejectedApproval || isPendingApproval || !!docNav.draftEntry;

  const getSubmitButtonText = () => {
    if (isSaving) {
      if (isApprovalDraftContext) return "Creating...";
      if (isEditMode) return "Updating...";
      return "Submitting...";
    }
    if (isApprovalDraftContext) return "Create";
    if (isEditMode) return "Update";
    return "Submit";
  };

  const onSubmitValid = async (data: T) => {
    if (uicEdit.enabled) return;
    const state = useInventoryDocument.getState();
    const currentUserId = user?.sapUserId;
    const finalData = { ...data, DocumentLines: state.lines } as unknown as T;
    const missingMandatoryFields = validateTemplateMandatoryFields(
      mandatoryKeys,
      finalData as unknown as Record<string, unknown>,
      INVENTORY_FIELD_LABELS
    );
    if (missingMandatoryFields.length > 0) {
      toast.error(`Please fill in the required field(s): ${missingMandatoryFields.join(", ")}`);
      return;
    }
    if (linesHaveInvalidQuantity(state.lines)) {
      toast.info("One or more items have a quantity of 0 or less. Please set a valid quantity before submitting.");
      return;
    }
    if (isBranchMissing((finalData as any).BPL_IDAssignedToInvoice)) {
      toast.error("Please select a branch before submitting.");
      return;
    }

    if (isBranchInactive((finalData as any).BPL_IDAssignedToInvoice)) {
      toast.error("The selected branch is inactive. Please choose an active branch before submitting.");
      return;
    }

    const buildDraftPatchPayload = () => buildInvDraftPayload(docType, finalData, state);

    if (docType === DocumentType.GoodIssue) {
      if (linesNeedSerialAllocation(state.lines)) {
        useInventoryDocument.getState().setSelectedLineForModal(null);
        useInventoryDocument.getState().setSerialModalOpen(true);
        return;
      }
      if (linesNeedBatchAllocation(state.lines)) {
        useInventoryDocument.getState().setSelectedLineForModal(null);
        useInventoryDocument.getState().setBatchModalOpen(true);
        return;
      }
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
      if (confirmedUnchanged) {
        setIsSaving(true);
        try {
          const result = await onSubmit(finalData);
          if (
            finishDraftSubmitNavigation(pathname, router, docType, result, () => {
              reset(defaultValues as any);
              resetStore();
            })
          ) {
            setIsSaving(false);
            return;
          }
          resetFormAndNav();
          setIsSaving(false);
          return;
        } catch (err: any) {
          setIsSaving(false);
          const msg = getSapErrorMessage(err) || (err as any)?.message || "";
          if (!/updated after it was approved|already updated after|updated after approval|re-?approv/i.test(msg)) {
            toast.error(msg || "Failed to create document from draft");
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
        const activeTemplates = await planDocumentApproval(
          currentUserId,
          docType,
          finalData as unknown as Record<string, unknown>
        );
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

    setIsSaving(true);
    try {
      await onSubmit(data);
      resetFormAndNav();
    } catch (err: any) {
      const message = getSapErrorMessage(err);
      toast.error(message || "Error submitting document");
    } finally {
      setIsSaving(false);
    }
  };

  const onSubmitInvalid: SubmitErrorHandler<T> = (errors) => {
    setIsSaving(false);
    console.error("Validation Errors:", errors);
    const getFirstErrorMessage = (errs: any): string | null => {
      if (!errs || typeof errs !== "object") return null;
      if (typeof errs.message === "string" && errs.message) return errs.message;
      for (const key in errs) {
        const err = errs[key];
        if (!err) continue;
        if (typeof err.message === "string" && err.message) {
          return `${key}: ${err.message}`;
        }
        const nestedMsg = getFirstErrorMessage(err);
        if (nestedMsg) return nestedMsg;
      }
      return null;
    };
    const message = getFirstErrorMessage(errors) || "Please check the document fields.";
    toast.error(message);
  };

  return (
    <InvDocContext.Provider value={config}>
     <FmsProvider value={fms}>
      <FormProvider {...methods}>
        <FmsKeyboardBridge />
        <FieldNameInspector allowedActions={allowedActions} />
        <UicEditOverlay
          enabled={uicEdit.enabled}
          templateName={uicEdit.templateName}
          tmplCode={uicEdit.templateCode}
          objType={uicEdit.objType}
          defaultOrder={INVENTORY_EDIT_ORDER}
          fieldLabels={INVENTORY_FIELD_LABELS}
          onExit={uicEdit.exit}
        >
        <form onSubmit={handleSubmit(onSubmitValid, onSubmitInvalid)} className="flex flex-col min-h-screen bg-background overflow-x-hidden">

          <HeaderActionPortal>
            <HeaderActions
              DocEntry={DocEntry}
              objectCode={docType}
              reset={reset}
              defaultValues={defaultValues}
              resetStore={resetStore}
              allowedActions={allowedActions}
              menuId={menuId ?? undefined}
            />
          </HeaderActionPortal>

          <div className="flex justify-between items-center px-6 py-3 border-b bg-muted">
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
                  engine={String(methods.watch("U_WP_ApprEngine" as never) || "")}
                  status={statusBadge}
                  draftEntry={Number(docNav.draftEntry) || undefined}
                />
              </h1>
            </div>
            {actions && <div>{actions}</div>}
          </div>

          <div className="flex-1 flex flex-col gap-4 p-6 overflow-y-auto overflow-x-hidden w-full min-w-0">
            {relMapStore.isOpen ? (
              <RelationshipMapView
                docType={relMapStore.docType || (config.type as number)}
                docEntry={relMapStore.docEntry || Number(DocEntry)}
                docNum={relMapStore.docNum || (methods.watch as any)("DocNum")}
                menuId={relMapStore.menuId}
                onClose={relMapStore.closeMap}
              />
            ) : (
              children
            )}
          </div>

          {!relMapStore.isOpen && (
            <div className="border-t px-6 py-4 flex items-center justify-end gap-4 bg-white shadow-md">

            {clientSettings.draftEnabled && config.enableDraft && onSaveDraft && !isEditMode && (
              <div className="mr-auto">
                <DraftSplitButton
                  docTypeKey={String(docType)}
                  disabled={isSaving || isSubmitting || isSavingDraft}
                  isSaving={isSavingDraft}
                  onSaveDraft={handleSaveDraft}
                />
              </div>
            )}

            {canCopyTo && (
              <Select
                value={selectedCopyTo}
                disabled={!DocEntry || DocEntry === 0 || isLoadingCopyFrom}
                onValueChange={handleCopyTo}
              >
                <SelectTrigger className="w-[180px] h-9 bg-black text-white hover:bg-zinc-800 focus:ring-0">
                  <div className="flex items-center gap-2">
                    {isLoadingCopyTo && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                    <SelectValue placeholder="Copy To" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={DocumentType.InvTransfer.toString()}>
                      Inventory Transfer
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}

            {canCopyFrom && (!DocEntry || DocEntry === 0) && (
              <Select
                value={selectedCopyFrom}
                onValueChange={(value) => {
                  handleCopyFrom(value);
                  setTimeout(() => setSelectedCopyFrom(""), 0);
                }}
              >
                <SelectTrigger
                  className="w-[180px] h-9 bg-black text-white hover:bg-zinc-800 focus:ring-0"
                  disabled={isLoadingCopyFrom || isLoadingCopyTo}
                >
                  <div className="flex items-center gap-2">
                    {isLoadingCopyFrom && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                    <SelectValue placeholder="Copy From" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={DocumentType.InvTransferReq.toString()}>
                      Inventory Transfer Req
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}

            <Button
              type="submit"
              disabled={isSaving || isSubmitting || (isEditMode && isClosed)}
              className="min-w-[100px]"
            >
              {getSubmitButtonText()}
            </Button>
          </div>
          )}

          <GenericModal
            title="Select Inventory Transfer Request"
            open={copyFromOpen}
            multiple={clientSettings.multiSelectCopyFromEnabled}
            onClose={() => setCopyFromOpen(false)}
            onSelect={handleSelectITR}
            data={itrData}
            columns={[
              { key: "index", label: "#" },
              { key: "DocNum", label: "Doc Num" },
              { key: "DocDate", label: "Doc Date" },
              { key: "FromWarehouse", label: "From Whse" },
              { key: "ToWarehouse", label: "To Whse" },
              { key: "OriginatorName", label: "Originator" },
              { key: "Comments", label: "Comments" },
            ]}
            getSelectValue={(item: any) => item.DocNum}
            isLoading={isLoadingCopyFrom}
            hasMore={itrHasMore}
            onLoadMore={handleLoadMoreITR}
            onSearch={handleItrSearch}
            searchValue={itrSearch}
          />
          <CopyFromLinesPickerModal
            open={copyFromPickerOpen}
            onClose={() => setCopyFromPickerOpen(false)}
            lines={copyFromPickerLines}
            onConfirm={handleCopyFromLinesConfirm}
          />
          <UDFLayout docType={docType} values={store.udfs} allowedFields={fieldAccess} />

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
                resetFormAndNav();
                return;
              }

              if (!pendingFinalData) return;
              const finalData = {
                ...(pendingFinalData as any),
                Comments: (pendingFinalData as any).Comments || "",
              } as T;

              await onSubmit(finalData);
              setPendingFinalData(null);
              resetFormAndNav();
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
    </InvDocContext.Provider>
  );
}
