"use client"
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { FieldValues, FormProvider, useForm, DefaultValues, SubmitErrorHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { DocumentConfig, getDocumentConfig } from "@/lib/config/production/documentConfig";
import { useIFPRDDocument } from "@/stores/production/useProductionDocument";
import { linesHaveInvalidQuantity } from "@/lib/sap/helpers/priceValidationHelper";
import { FilePlus2, Keyboard, Loader2 } from "lucide-react";
import { HeaderActionPortal } from "@/components/header-portal";
import { HeaderModalAction } from "@/components/header-modal-action";
import { KeyboardShortcutsContent } from "@/components/keyboard-shortcuts-content";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { DocumentType, DRAFT_OBJECT_TYPES } from "@/types/master/DocumentType";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { resolveDocNavParams, clearDocNavParams } from "@/lib/docNavParams";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";


import { useUDFStore } from "@/stores/useUDFStore";
import { UDFLayout } from "@/components/shared/UDFSheet";
import HeaderActions from "@/components/Custom/HeaderAction";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { planDocumentApproval, submitApprovalRequest, validateDraftChanged, interpretReApprovalResponse } from "@/api+/sap/Templates/approvalTemplate";
import { APPROVED_DOC_EDIT_BLOCKED_MSG, REJECTED_DOC_EDIT_BLOCKED_MSG } from "@/lib/approval/approvalCondition";
import { runReopenApproval } from "@/lib/approval/reopenApproval";
import { resolveApprovalHeaderBadges, mapAuthorizationStatus, isAuthorizationWithout, resolveLiveApprovalStatus, approvalFlagsFromStatus, resolveWorkflowHeaderBadges, isWpGeneratedStatus } from "@/lib/approval/approvalHeaderBadge";
import { finishDraftSubmitNavigation } from "@/lib/draftNavigation";
import { WpDraftApprovalActions } from "@/components/approval/WpDraftApprovalActions";
import { useUserHasApprovalTemplate } from "@/hooks/useApprovalDocuments";
import { hasDraftChanges } from "@/lib/approval/approvalChanges";
import { ApprovalTemplate } from "@/types/template.type";
import { RequestDocumentGenerationModal } from "@/modals/RequestDocumentGenerationModal";
import { useAuth } from "@/context/authContext";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";
import { isRouteAllowed } from "@/lib/menu-data";
import { patchDraftDocument } from "@/api+/sap/draft/draftService";
import { useFMS, FmsProvider } from "@/hooks/useFMS";
import { FmsKeyboardBridge } from "@/components/Custom/FmsKeyboardBridge";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import FMSSelectionModal from "@/modals/FMSSelectionModal";
import { PRODUCTION_HEADER_FIELDS, PRODUCTION_FOOTER_FIELDS } from "@/lib/config/documentFieldsConfig";
import { UicConfigProvider, useUicConfig, validateTemplateMandatoryFields } from "@/hooks/useDocumentTemplate";
import { UicEditOverlay } from "@/components/ui-customization/UicEditOverlay";
import { useUicPageEdit } from "@/hooks/useUicPageEdit";

const PRDDocContext = createContext<DocumentConfig | null>(null);

export const usePRDDocConfig = () => {
  const context = useContext(PRDDocContext);
  if (!context) throw new Error("usePRDDocConfig must be used within PRDDocumentLayout");
  return context;
};

interface PRDDocumentLayoutProps<T extends FieldValues> {
  schema: z.ZodType<T>;
  defaultValues: T;
  onSubmit: (data: T) => Promise<void>;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  docType: DocumentType;
  skipAutoReset?: boolean;
}

export function PRDDocumentLayout<T extends FieldValues>(props: PRDDocumentLayoutProps<T>) {
  return (
    <UicConfigProvider objType={props.docType}>
      <PRDDocumentLayoutInner {...props} />
    </UicConfigProvider>
  );
}

const PRODUCTION_FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [...PRODUCTION_HEADER_FIELDS, ...PRODUCTION_FOOTER_FIELDS].map((f) => [f.key, f.title])
);

const PRODUCTION_EDIT_ORDER: Record<string, number> = Object.fromEntries(
  Object.keys(PRODUCTION_FIELD_LABELS).map((key, index) => [key, (index + 1) * 10])
);

function PRDDocumentLayoutInner<T extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  children,
  actions,
  docType,
  skipAutoReset = false,
}: PRDDocumentLayoutProps<T>) {
  const { mandatoryKeys } = useUicConfig();

  const config = React.useMemo(() => getDocumentConfig(docType), [docType]);
  const { allowedActions } = useDocumentRights(docType);
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const uicEdit = useUicPageEdit(docType);
  const docNav = resolveDocNavParams(searchParams, pathname);
  const headerBadges = useMemo(() => resolveApprovalHeaderBadges(docNav), [docNav]);


  const { user } = useAuth();
  const [approvalTemplates, setApprovalTemplates] = React.useState<ApprovalTemplate[]>([]);
  const [approvalModalOpen, setApprovalModalOpen] = React.useState(false);
  const [pendingFinalData, setPendingFinalData] = React.useState<T | null>(null);
  const [isCheckingApproval, setIsCheckingApproval] = React.useState(false);
  const [pendingReApproval, setPendingReApproval] = React.useState<{ draftId: number; docType: string | number } | null>(null);

  const [badgeState, setBadgeState] = React.useState<"draft" | "approved" | null>(() => {
    const draftEntryParam = docNav.draftEntry;
    const docEntryParam = docNav.docEntry;
    const isDraft = Boolean(draftEntryParam) && (docNav.draft ?? searchParams.get("draft")) === "1";

    if (isDraft) return "draft";
    if (docEntryParam) return "approved";
    return null;
  });
  const fetchUdfDefinitions = useUDFStore(state => state.fetchDefinitions);
  const [isCopyingToInventory, setIsCopyingToInventory] = React.useState(false);

  useEffect(() => {
    fetchUdfDefinitions(docType);
  }, [docType, fetchUdfDefinitions]);

  const setFieldAccess = useIFPRDDocument((state) => state.setFieldAccess);
  const fieldAccess = useIFPRDDocument((state) => state.fieldAccess);
  useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);

  const methods = useForm<T>({
    resolver: zodResolver(schema as any),
    defaultValues: defaultValues as DefaultValues<T>,
    mode: "onSubmit",
  });

  const { watch, reset, handleSubmit, formState: { isSubmitting, isDirty } } = methods;
  const { lines, attachments, reset: lineReset, initialStatus, udfs, setDocType, loadedDraftData } = useIFPRDDocument();
  const previousDocType = useRef<DocumentType | null>(null);

  const authStatus = watch("AuthorizationStatus" as any);
  const wpApprStatus = watch("U_WP_ApprStatus" as any);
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
  const loadedEntry = Number(watch("DocEntry" as any)) || Number(watch("AbsoluteEntry" as any)) || 0;
  const isPostedLoaded = loadedEntry > 0 && !loadedDraftData && !docNav.draftEntry;
  const documentLoaded = loadedEntry > 0 || !!loadedDraftData;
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
    const storeDocType =
      useIFPRDDocument.getState().docType;

    const isDocTypeChange =
      storeDocType !== docType ||
      previousDocType.current !== null &&
      previousDocType.current !== docType;

    if (isDocTypeChange && !skipAutoReset) {
      lineReset(docType);
      reset(defaultValues as any);
    } else {
      setDocType(docType);
    }

    previousDocType.current = docType;
  }, [docType, setDocType, lineReset, reset, defaultValues, skipAutoReset]);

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
    getLines: () => useIFPRDDocument.getState().lines as any,
    onMultipleResults: (rows, columns, targetField, onSelect) => {
      setFmsSelectionData({ rows, columns, targetField, onSelect });
      setFmsSelectionOpen(true);
    },
  });

  useEffect(() => {
    const currentValues = methods.getValues();
    const isDocumentLoaded =
      (currentValues as any).AbsoluteEntry > 0 ||
      (currentValues as any).DocEntry > 0;
    const { lines: storeLines, attachments: storeAttachments } = useIFPRDDocument.getState();
    const hasStoreContent = storeLines.length > 0 || storeAttachments.length > 0;

    if (!isDirty && !isDocumentLoaded && !hasStoreContent && !skipAutoReset) {
      ResetForm(); 
    }
  }, [defaultValues, isDirty, skipAutoReset]);

  const ResetForm = () => {
    const today = new Date().toISOString().split("T")[0];
    reset({
      ...defaultValues,
      CardCode: "",
      CardName: "",
      Comments: "",
      DocNum: 0,
      DocEntry: 0,
      ItemNo: "",
      ProductDescription: "",
      AbsoluteEntry: 0,
      TaxDate: today,
      CreationDate: today,
      StartDate: today,
      DueDate: today,
    } as any);
    lineReset();
  };

  const finishAndReset = () => {
    ResetForm();
    clearDocNavParams(router, pathname);
  };

  const handleCopyFrom = (selected: string) => {
    if (selected !== DocumentType.InvTransferReq.toString()) return;

    const currentValues = methods.getValues() as any;
    const state = useIFPRDDocument.getState();

    if (state.lines.length === 0) {
      toast.error("Please add production order lines first.");
      return;
    }

    setIsCopyingToInventory(true);

    const headerWarehouse = currentValues.Warehouse || "";
    const mappedLines = state.lines.map((line: any, index: number) => {
      const sourceWarehouse = line.Warehouse || headerWarehouse || "";

      return {
        ItemCode: line.ItemNo || line.ItemCode || "",
        Dscription: line.ItemName || line.ItemDescription || "",
        FromWhsCode: headerWarehouse || sourceWarehouse,
        FromBinLoc: "",
        ToBinLoc: "",
        FisrtBin: "",
        WhsCode: sourceWarehouse,
        Quantity: Number(line.PlannedQuantity ?? line.BaseQuantity ?? 0),
        ItemCost: 0,
        LineTotal: 0,
        UoMCode: line.UoMCode || "",
        unitMsr: "",
        PlPaWght: 0,
        U_LastPrice: 0,
        OcrCode2: "",
        OcrCode3: "",
        OcrCode4: "",
        U_OQCR: "",
        U_OQDC: "",
        U_FBRQty: 0,
        U_SaleType: "Retail",
        U_FurtherTax: 0,
        LineNum: index,
        ItemType: line.ItemType || "",
      };
    });

    useInventoryDocument.setState({
      lines: mappedLines.filter((line: any) => line.ItemType != 'pit_Resource'),
      fromWarehouse: mappedLines[0]?.FromWhsCode || headerWarehouse || "",
      toWarehouse: mappedLines[0]?.WhsCode || "",
      comments: `Copied from Production Order ${currentValues.DocNum || currentValues.AbsoluteEntry || currentValues.ItemNo || ""}`.trim(),
      journalMemo: "Inventory Transfer",
      DocEntry: 0,
      DocNum: 0,
      docDate: new Date().toISOString().split("T")[0],
      customer: null,
      attachments: [],
      isCopyingTo: true,
    });

    clearDocNavParams();
    router.push("/dashboard/inventory/transfer-request");
  };

  const onSubmitError: SubmitErrorHandler<T> = (errors) => {
    const entries = Object.entries(errors);
    if (entries.length > 0) {
      const [fieldName, error] = entries[0];
      const message = (error as any).message || "Please check this field";
      toast.error(`Validation Error on [${fieldName}]: ${message}`);
    }
  };

  return (
    <PRDDocContext.Provider value={config}>
     <FmsProvider value={fms}>
      <FormProvider {...methods}>
        <FmsKeyboardBridge />
        <FieldNameInspector allowedActions={allowedActions} />

        <UicEditOverlay
          enabled={uicEdit.enabled}
          templateName={uicEdit.templateName}
          tmplCode={uicEdit.templateCode}
          objType={uicEdit.objType}
          defaultOrder={PRODUCTION_EDIT_ORDER}
          fieldLabels={PRODUCTION_FIELD_LABELS}
          columns={3}
          onExit={uicEdit.exit}
        >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (uicEdit.enabled) return;
            handleSubmit(async (data) => {
              const missingMandatoryFields = validateTemplateMandatoryFields(
                mandatoryKeys,
                data as unknown as Record<string, unknown>,
                PRODUCTION_FIELD_LABELS
              );
              if (missingMandatoryFields.length > 0) {
                toast.error(`Please fill in the required field(s): ${missingMandatoryFields.join(", ")}`);
                return;
              }
              if (linesHaveInvalidQuantity(useIFPRDDocument.getState().lines, "PlannedQuantity")) {
                toast.info("One or more items have a quantity of 0 or less. Please set a valid quantity before submitting.");
                return;
              }

              const isLoadedDocumentForSeries = Boolean(watch("AbsoluteEntry" as any) || watch("DocEntry" as any));
              if (!isLoadedDocumentForSeries && !(Number((data as any).Series) > 0)) {
                toast.error(
                  useIFPRDDocument.getState().seriesError ||
                    "A document series could not be determined for this document type. Please contact your SAP administrator before creating this document."
                );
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
                const prdState = useIFPRDDocument.getState();
                const approvedChanged = hasDraftChanges(prdState.loadedDraftData, prdState.lines, data);
                const confirmedUnchanged = approvedChanged
                  ? false
                  : !(await validateDraftChanged(Number(docNav.draftEntry), prdState.lines, data as any));

                if (confirmedUnchanged) {
                  try {
                    const result = await onSubmit(data as any);
                    if (finishDraftSubmitNavigation(pathname, router, docType, result, ResetForm)) {
                      setBadgeState(null);
                      return;
                    }
                    finishAndReset();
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
              const isEditMode = Boolean(watch("AbsoluteEntry" as any) || watch("DocEntry" as any));

              if (currentUserId && !isEditMode && badgeState !== "approved") {
                setIsCheckingApproval(true);
                try {
                  const prdLines = useIFPRDDocument.getState().lines;
                  const activeTemplates = await planDocumentApproval(currentUserId, docType, {
                    ...(data as object),
                    DocumentLines: prdLines,
                  });
                  if (activeTemplates && activeTemplates.length > 0) {
                    setApprovalTemplates(activeTemplates);
                    setPendingFinalData(data as any);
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

              await onSubmit(data as any);
              finishAndReset();
              setBadgeState(null);
            }, onSubmitError)(e);
          }}
          className="flex flex-col min-h-screen bg-background"
        >


          <HeaderActionPortal>
            <HeaderActions
              DocEntry={watch("DocEntry" as any) || 0}
              objectCode={docType}
              reset={reset}
              defaultValues={defaultValues}
              resetStore={ResetForm}
              allowedActions={allowedActions}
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
                  engine={String(watch("U_WP_ApprEngine" as never) || "")}
                  status={statusBadge}
                  draftEntry={Number(docNav.draftEntry) || undefined}
                />
              </h1>
            </div>

            {actions && <div>{actions}</div>}
          </div>

          <div className="flex-1 flex flex-col gap-4 p-6 w-full">
            {children}
          </div>
          <div className="border-t px-6 py-4 flex justify-end gap-4 bg-white shadow-md">
            <div className="flex items-center gap-3">
              {getFieldSettings(docType, "headerFieds", "CopyFrom").visible !== false && (
                <Select
                  value=""
                  onValueChange={handleCopyFrom}
                >
                  <SelectTrigger
                    className="w-[180px] h-9 bg-black text-white hover:bg-zinc-800 focus:ring-0"
                    disabled={isCopyingToInventory}
                  >
                    <div className="flex items-center gap-2">
                      {isCopyingToInventory && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                      <SelectValue placeholder="Copy To" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {docType === DocumentType.ProductionOrder &&
                        isRouteAllowed("/dashboard/inventory/transfer-request", user?.allowedModules) && (
                        <SelectItem value={DocumentType.InvTransferReq.toString()}>
                          Inventory Transfer Request
                        </SelectItem>
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}


              {initialStatus !== "boposClosed" && (
                <Button type="submit" disabled={isSubmitting || (docType === DocumentType.IssueForProduction && lines.length === 0)}>
                  {isSubmitting
                    ? "Saving..."
                    : (isApprovedDraft || isRejectedApproval || isPendingApproval || !!docNav.draftEntry)
                      ? "Create"
                      : ((watch("AbsoluteEntry" as any) || watch("DocEntry" as any)) ? "Update" : "Submit")}
                </Button>
              )}
            </div>
          </div>
          <UDFLayout docType={docType} values={udfs} allowedFields={fieldAccess} />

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
                finishAndReset();
                setBadgeState(null);
                return;
              }

              if (!pendingFinalData) return;

              const firstRemarks = approvalTemplates[0]
                ? (remarksMap[approvalTemplates[0].Code] ?? "").trim()
                : "";
              const finalData = {
                ...(pendingFinalData as any),
                Comments: firstRemarks || (pendingFinalData as any).Comments || (pendingFinalData as any).Remarks || "",
                Remarks: firstRemarks || (pendingFinalData as any).Remarks || "",
              } as T;

              await onSubmit(finalData);
              setPendingFinalData(null);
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
    </PRDDocContext.Provider>
  );
}
