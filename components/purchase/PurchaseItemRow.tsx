import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, Trash } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { WarehouseSelectorDialog } from "@/modals/WarehouseSelectorDialog";
import { UoMSelectorDialog } from "@/modals/UoMSelectorDialog";
import { BusinessPartnerSelectorDialog } from "@/modals/BusinessPartnerSelectorDialog";
import { GenericModal } from "@/modals/GenericModal";
import { calculateFreightTax, calculateLineTax } from "@/utils/taxCalculations";
import { costingCodeField, cogsCostingCodeField } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached, type DistributionRule } from "@/api+/sap/master-data/distribution/distributionService";
import { useActiveDimensions } from "@/hooks/useActiveDimensions";
import { PurchaseDocumentLine } from "@/types/purchase/purchaseDocuments.type";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { usePurchaseDocConfig } from "./PurchaseDocumentLayout";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { isPostedPurchaseDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import { resolveBranchForWarehouse, resolveBranchName } from "@/lib/sap/helpers/branchHelper";
import { useBranchStore } from "@/stores/useBranchStore";
import { isManualUom } from "@/utils/inventoryUom";
import { LineUDFCells } from "@/components/shared/LineUDFCells";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { CopyDownField } from "@/components/shared/CopyDownField";
import { usePositiveField } from "@/lib/validation/usePositiveField";
import { useLineFmsAuto } from "@/hooks/useFMS";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { getBusinessPartnerProjects } from "@/api+/sap/BusinessPartner/BPService";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { DocumentType } from "@/types/master/DocumentType";
import { Checkbox } from "@/components/ui/checkbox";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { fetchItemByCode } from "@/lib/sap/helpers/itemCacheHelper";

interface Props {
  index: number;
  line: PurchaseDocumentLine;
  documentMode?: "items" | "service";
}

const glAccountColumns = [
  { key: "Code", label: "G/L Account" },
  { key: "Name", label: "G/L Account Name" },
];

export function PurchaseItemRow({ index, line, documentMode = "items" }: Props) {
  const { watch } = useFormContext();
  const { updateLineByIndex, removeLineByIndex, fieldAccess, copyFieldToLinesBelow } = usePurchaseDocument();
  const { freightsWithCharges, freightTypes, warehouses } = useMasterDataStore();
  const { allBranches } = useBranchStore();
  const config = usePurchaseDocConfig();
  const chartOfAccounts = useChartOfAccountsStore((state) => state.chartOfAccounts);
  const chartOfAccountsHasMore = useChartOfAccountsStore((state) => state.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((state) => state.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((state) => state.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((state) => state.loadMoreChartOfAccounts);

  const isService = documentMode === "service";

  const isFinancialPurchaseDoc = isPostedPurchaseDocType(config.type);
  const needsLineRequiredDateColumn =
    config.type === DocumentType.PurchaseRequests || config.type === DocumentType.PurchaseQuotation;

  const docEntry = watch("DocEntry");
  const isEditMode = Boolean(docEntry && Number(docEntry) > 0);
  const isLineClosed = line.IsClosed === "tYES";
  const isLineUpdateBlocked = isFinancialPurchaseDoc && isEditMode;
  const isLineDisabled = isLineClosed || isLineUpdateBlocked;

  const isFieldEnabled = (fieldName: string) => {
    return getFieldSettings(config.type, "linesFieds", fieldName).enable !== false && !isLineDisabled;
  };

  const isFieldVisible = (fieldName: string) => {
    return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "linesFieds", fieldName).visible !== false;
  };

  const [draftLine, setDraftLine] = useState(line);
  const patchLine = (patch: { [key: string]: any }) => {
    setDraftLine((prev) => ({ ...prev, ...patch }));
    updateLineByIndex(index, patch);
  };
  useLineFmsAuto(draftLine, patchLine, isLineDisabled);
  const qtyGuard = usePositiveField("Quantity", line.Quantity);
  const [whDialogOpen, setWhDialogOpen] = useState(false);
  const [uomDialogOpen, setUomDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [distModalOpen, setDistModalOpen] = useState(false);
  const [glAccountModalOpen, setGlAccountModalOpen] = useState(false);
  const [glAccountSearch, setGlAccountSearch] = useState("");

  useEffect(() => {
    if (!glAccountModalOpen) return;
    const state = useChartOfAccountsStore.getState();
    if (state.chartOfAccounts.length === 0 && !state.isLoading) {
      void loadChartOfAccounts();
    }
  }, [glAccountModalOpen, loadChartOfAccounts]);

  const debouncedLoadChartOfAccounts = useDebouncedCallback((value: string) => {
    void loadChartOfAccounts(value);
  }, 400);
  const [activeDistField, setActiveDistField] = useState("");
  const [distRuleOptions, setDistRuleOptions] = useState<DistributionRule[]>([]);
  const [distRulesLoading, setDistRulesLoading] = useState(false);
  const activeDimensions = useActiveDimensions();
  const { multiBranchEnabled, WithholdingTaxPHandle, loaded: approvalSettingsLoaded } = useApprovalSettings();
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const isApplicableWTaxDocType =
    (config.type as number) === DocumentType.APInvoice ||
    (config.type as number) === DocumentType.APCreditMemo ||
    (config.type as number) === DocumentType.APDownPaymentInvoice;
  const isWTaxUiEnabled =
    isApplicableWTaxDocType &&
    approvalSettingsLoaded &&
    WithholdingTaxPHandle === "Y" &&
    bpSubjectToWithholdingTax === "boYES";
  // patchLine -> updateLineByIndex -> calculateTotals(), which itself re-syncs the
  // Withholding Tax Table's Base Amount for every row, so no separate recalc call is needed.
  const handleWTLiableChange = (checked: boolean) => {
    patchLine({ WTLiable: checked });
  };
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const loadProjects = async () => {
    try {
      setProjectsLoading(true);
      const response = await getBusinessPartnerProjects();
      setProjects(response);
    } catch (error) {
      console.error("Failed to load projects:", error);
      setProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  };

  useEffect(() => {
    setDraftLine(line);
  }, [line, index]);

  useEffect(() => {
    if (isService) return;
    if (line.WarehouseCode && line.BPLid === undefined) {
      const branchId = resolveBranchForWarehouse(line.WarehouseCode, warehouses);
      if (branchId !== undefined) {
        updateLineByIndex(index, { BPLid: branchId });
      }
    }
  }, [isService, line.WarehouseCode, line.BPLid, warehouses, index]);

  useEffect(() => {
    calculateAndUpdate(draftLine);
  }, [
    draftLine.Quantity,
    draftLine.Price,
    draftLine.LineTotal,
    draftLine.DiscountPercent,
    draftLine.TaxCode,
    draftLine.ItemCode,
    draftLine.Freight1LCAmount,
    draftLine.Freight1TaxGroup,
    draftLine.Freight2LCAmount,
    draftLine.Freight2TaxGroup,
    draftLine.Freight3LCAmount,
    draftLine.Freight3TaxGroup,
    freightsWithCharges,
  ]);

  const calculateAndUpdate = (lineData: PurchaseDocumentLine) => {
    const discount = Number(lineData.DiscountPercent) || 0;

    const selectedTax = freightsWithCharges.find(t => (t.Code || (t as any).code) === lineData.TaxCode);
    let itemTaxRate = Number(selectedTax?.Rate || 0);

    const f1 = calculateFreightTax(Number(lineData.Freight1LCAmount || 0), lineData.Freight1TaxGroup || "", freightsWithCharges);
    const f2 = calculateFreightTax(Number(lineData.Freight2LCAmount || 0), lineData.Freight2TaxGroup || "", freightsWithCharges);
    const f3 = calculateFreightTax(Number(lineData.Freight3LCAmount || 0), lineData.Freight3TaxGroup || "", freightsWithCharges);
    const freightTax = f1.taxAmount + f2.taxAmount + f3.taxAmount;

    if (isService) {
      const serviceAmount = Number(lineData.LineTotal) || 0;
      const discountedAmount = serviceAmount * (1 - discount / 100);
      const serviceTax = (discountedAmount * itemTaxRate) / 100;
      const taxTotal = Number((serviceTax + freightTax).toFixed(2));
      const grossTotal = Number((discountedAmount + taxTotal).toFixed(2));

      const updatedLine = {
        ...lineData,
        TaxRate: itemTaxRate,
        Freight1TaxRate: f1.rate,
        Freight1TaxLCAmount: Number(f1.taxAmount.toFixed(2)),
        Freight2TaxRate: f2.rate,
        Freight2TaxLCAmount: Number(f2.taxAmount.toFixed(2)),
        Freight3TaxRate: f3.rate,
        Freight3TaxLCAmount: Number(f3.taxAmount.toFixed(2)),
        GrossTotal: grossTotal,
      };

      setDraftLine(updatedLine);
      updateLineByIndex(index, updatedLine);
      return;
    }

    const updatedLine = {
      ...lineData,
      TaxRate: itemTaxRate,
      Freight1TaxRate: f1.rate,
      Freight1TaxLCAmount: f1.taxAmount,
      Freight2TaxRate: f2.rate,
      Freight2TaxLCAmount: f2.taxAmount,
      Freight3TaxRate: f3.rate,
      Freight3TaxLCAmount: f3.taxAmount,
    };

    updateLineByIndex(index, updatedLine);
  };

  const openDistModal = async (field: string, dimension: number) => {
    setActiveDistField(field);
    setDistModalOpen(true);
    setDistRulesLoading(true);
    try {
      const rules = await getDistributionRulesCached(dimension);
      setDistRuleOptions(rules);
    } finally {
      setDistRulesLoading(false);
    }
  };

  if (isService) {
    return (
      <>
        <td className="py-1 px-2 border-r border-neutral-200 text-center w-[48px]">
          {index + 1}
        </td>
        <td className="py-1 px-2 border-r border-neutral-200 text-center w-[40px]">
          <Button
            type="button"
            variant="ghost"
            className="h-6 w-6 p-0 hover:bg-red-100/10"
            onClick={() => removeLineByIndex(index)}
            disabled={isLineDisabled}
            title="Remove service"
          >
            <Trash className={`h-4 w-4 ${isLineDisabled ? "text-gray-400" : "text-red-500"}`} />
          </Button>
        </td>

        {isFieldVisible("AccountCode") && (
          <td className="py-2 px-2">
            <div className="flex items-center gap-1">
              <Input
                className="h-8 w-full text-left bg-neutral-100"
                value={draftLine.AccountCode || ""}
                disabled
                readOnly
              />
              <FieldLookupButton
                hasValue={Boolean(draftLine.AccountCode)}
                variant="outline"
                className="h-8 w-8 shrink-0"
                onSearch={() => setGlAccountModalOpen(true)}
                onClear={() => patchLine({ AccountCode: "", AccountName: "", ItemCode: "", ItemName: "" })}
                disabled={!isFieldEnabled("AccountCode")}
              />
            </div>
          </td>
        )}

        {isFieldVisible("AccountName") && (
          <td className="py-2 px-2">
            <Input
              className="h-8 w-full text-left bg-neutral-100"
              value={draftLine.AccountName || ""}
              disabled
              readOnly
            />
          </td>
        )}

        {isFieldVisible("Description") && (
          <td className="py-2 px-2">
            <Input
              className="h-8 w-full text-left bg-neutral-100"
              value={draftLine.Description || ""}
              onChange={(e) => patchLine({ Description: e.target.value })}
              disabled={!isFieldEnabled("Description")}
            />
          </td>
        )}

        {isFieldVisible("DiscountPercent") && (
          <td className="py-2 px-2">
            <Input
              className="h-6 w-full text-right"
              type="number"
              step="any"
              min={0}
              max={100}
              disabled={!isFieldEnabled("DiscountPercent")}
              value={draftLine.DiscountPercent || 0}
              onChange={(e) => {
                const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                setDraftLine({ ...draftLine, DiscountPercent: val });
              }}
            />
          </td>
        )}

        {isFieldVisible("TaxCode") && (
          <td className="py-2 px-2">
            <CopyDownField
              disabled={!isFieldEnabled("TaxCode")}
              onCopyDown={() => copyFieldToLinesBelow(index, "TaxCode", draftLine.TaxCode)}
            >
              <Select
                value={draftLine.TaxCode || ""}
                disabled={!isFieldEnabled("TaxCode")}
                onValueChange={(val) => patchLine({ TaxCode: val })}
              >
                <SelectTrigger className="h-6 w-full text-xs">
                  <SelectValue placeholder="Tax" />
                </SelectTrigger>
                <SelectContent>
                  {freightsWithCharges?.map((grp: any) => {
                    const code = grp.Code || grp.code;
                    const name = grp.Name || grp.name;
                    return (
                      <SelectItem key={code} value={code} className="text-xs">
                        {code} - {name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </CopyDownField>
          </td>
        )}

        {needsLineRequiredDateColumn && isFieldVisible("RequiredDate") && (
          <td className="py-2 px-2">
            <Input
              type="date"
              className="h-6 w-full text-xs"
              value={draftLine.RequiredDate || ""}
              onChange={(e) => setDraftLine({ ...draftLine, RequiredDate: e.target.value })}
              onBlur={() => {
                patchLine({ RequiredDate: draftLine.RequiredDate });
                const headerRequiredDate = watch("RequiredDate");
                if (draftLine.RequiredDate && headerRequiredDate && draftLine.RequiredDate !== headerRequiredDate) {
                  toast.warning(`Required Date for ${draftLine.AccountCode || "this line"} does not match the header Required Date.`);
                }
              }}
              disabled={!isFieldEnabled("RequiredDate")}
            />
          </td>
        )}

        {isFieldVisible("LineTotal") && (
          <td className="py-2 px-2">
            <Input
              type="number"
              step="any"
              className="h-6 w-full text-right"
              value={draftLine.LineTotal ?? ""}
              disabled={!isFieldEnabled("LineTotal")}
              onChange={(e) => {
                const value = Number(e.target.value) || 0;
                setDraftLine((prev) => ({ ...prev, LineTotal: value }));
              }}
            />
          </td>
        )}

        {isFieldVisible("OpenAmount") && (
          <td className="py-2 px-2">
            <Input
              type="number"
              step="any"
              className="h-6 w-full text-right bg-neutral-100"
              value={draftLine.OpenAmount ?? draftLine.LineTotal ?? ""}
              disabled
              readOnly
            />
          </td>
        )}

        {isFieldVisible("TaxAmount") && (
          <td className="py-2 px-2">
            <Input
              className="h-6 w-full text-right bg-neutral-100"
              value={draftLine.TaxAmount ?? 0}
              disabled
              readOnly
            />
          </td>
        )}

        {isFieldVisible("Project") && (
          <td className="w-[140px]">
            <CopyDownField
              disabled={!isFieldEnabled("Project")}
              onCopyDown={() => copyFieldToLinesBelow(index, "Project", draftLine.Project)}
            >
              <div className="flex items-center gap-1">
                <Input
                  className="h-6 w-full bg-gray-100 text-left text-xs"
                  value={draftLine.Project || ""}
                  disabled
                  readOnly
                />
                <FieldLookupButton
                  hasValue={Boolean(draftLine.Project)}
                  onSearch={() => {
                    loadProjects();
                    setProjectModalOpen(true);
                  }}
                  onClear={() => patchLine({ Project: "" })}
                  disabled={!isFieldEnabled("Project")}
                />
              </div>
            </CopyDownField>
          </td>
        )}

        {isFieldVisible("Freight1Type") && (
          <td className="py-2 px-2">
            <Select
              value={draftLine.Freight1Type || ""}
              disabled={!isFieldEnabled("Freight1Type")}
              onValueChange={(val) => {
                const selectedType = freightTypes?.find((t: any) => t.ExpnsCode?.toString() === val);
                const updated = { ...draftLine, Freight1Type: val, Freight1TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "" };
                setDraftLine(updated);
                calculateAndUpdate(updated);
              }}
            >
              <SelectTrigger className="h-6 w-full text-xs">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                {freightTypes?.map((type: any) => (
                  <SelectItem key={type.ExpnsCode} value={type.ExpnsCode?.toString()} className="text-xs">
                    {type.ExpnsName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        )}

        {isFieldVisible("Freight1LCAmount") && (
          <td className="py-2 px-2">
            <Input
              className="h-6 w-full text-right"
              type="number"
              step="any"
              disabled={!isFieldEnabled("Freight1LCAmount")}
              value={draftLine.Freight1LCAmount || 0}
              onChange={(e) => setDraftLine((prev) => ({ ...prev, Freight1LCAmount: Number(e.target.value) }))}
              onBlur={() => calculateAndUpdate(draftLine)}
            />
          </td>
        )}

        {isFieldVisible("Freight2Type") && (
          <td className="py-2 px-2">
            <Select
              value={draftLine.Freight2Type || ""}
              disabled={!isFieldEnabled("Freight2Type")}
              onValueChange={(val) => {
                const selectedType = freightTypes?.find((t: any) => t.ExpnsCode?.toString() === val);
                const updated = { ...draftLine, Freight2Type: val, Freight2TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "" };
                setDraftLine(updated);
                calculateAndUpdate(updated);
              }}
            >
              <SelectTrigger className="h-6 w-full text-xs">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                {freightTypes?.map((type: any) => (
                  <SelectItem key={type.ExpnsCode} value={type.ExpnsCode?.toString()} className="text-xs">
                    {type.ExpnsName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        )}

        {isFieldVisible("Freight2LCAmount") && (
          <td className="py-2 px-2">
            <Input
              className="h-6 w-full text-right"
              type="number"
              step="any"
              disabled={!isFieldEnabled("Freight2LCAmount")}
              value={draftLine.Freight2LCAmount || 0}
              onChange={(e) => setDraftLine((prev) => ({ ...prev, Freight2LCAmount: Number(e.target.value) }))}
              onBlur={() => calculateAndUpdate(draftLine)}
            />
          </td>
        )}

        {isFieldVisible("Freight3Type") && (
          <td className="py-2 px-2">
            <Select
              value={draftLine.Freight3Type || ""}
              disabled={!isFieldEnabled("Freight3Type")}
              onValueChange={(val) => {
                const selectedType = freightTypes?.find((t: any) => t.ExpnsCode?.toString() === val);
                const updated = { ...draftLine, Freight3Type: val, Freight3TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "" };
                setDraftLine(updated);
                calculateAndUpdate(updated);
              }}
            >
              <SelectTrigger className="h-6 w-full text-xs">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                {freightTypes?.map((type: any) => (
                  <SelectItem key={type.ExpnsCode} value={type.ExpnsCode?.toString()} className="text-xs">
                    {type.ExpnsName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        )}

        {isFieldVisible("Freight3LCAmount") && (
          <td className="py-2 px-2">
            <Input
              className="h-6 w-full text-right"
              type="number"
              step="any"
              disabled={!isFieldEnabled("Freight3LCAmount")}
              value={draftLine.Freight3LCAmount || 0}
              onChange={(e) => setDraftLine((prev) => ({ ...prev, Freight3LCAmount: Number(e.target.value) }))}
              onBlur={() => calculateAndUpdate(draftLine)}
            />
          </td>
        )}

        {activeDimensions.flatMap((n) => {
          const costingField = costingCodeField(n);
          const cogsField = cogsCostingCodeField(n);
          return [
            isFieldVisible(costingField) && (
              <td className="py-2 px-2 w-[160px]" key={costingField}>
                <CopyDownField
                  disabled={!isFieldEnabled(costingField)}
                  onCopyDown={() =>
                    copyFieldToLinesBelow(index, costingField as any, (draftLine as any)[costingField])
                  }
                >
                  <div className="flex items-center gap-1">
                    <Input
                      className="h-6 w-full bg-gray-100 text-left text-xs"
                      value={(draftLine as any)[costingField] || ""}
                      disabled
                      readOnly
                    />
                    <FieldLookupButton
                      hasValue={Boolean((draftLine as any)[costingField])}
                      className="h-6 w-6"
                      onSearch={() => openDistModal(costingField, n)}
                      onClear={() => patchLine({ [costingField]: "" })}
                      disabled={!isFieldEnabled(costingField)}
                    />
                  </div>
                </CopyDownField>
              </td>
            ),
            isFieldVisible(cogsField) && (
              <td className="py-2 px-2 w-[160px]" key={cogsField}>
                <CopyDownField
                  disabled={!isFieldEnabled(cogsField)}
                  onCopyDown={() =>
                    copyFieldToLinesBelow(index, cogsField as any, (draftLine as any)[cogsField])
                  }
                >
                  <div className="flex items-center gap-1">
                    <Input
                      className="h-6 w-full bg-gray-100 text-left text-xs"
                      value={(draftLine as any)[cogsField] || ""}
                      disabled
                      readOnly
                    />
                    <FieldLookupButton
                      hasValue={Boolean((draftLine as any)[cogsField])}
                      className="h-6 w-6"
                      onSearch={() => openDistModal(cogsField, n)}
                      onClear={() => patchLine({ [cogsField]: "" })}
                      disabled={!isFieldEnabled(cogsField)}
                    />
                  </div>
                </CopyDownField>
              </td>
            ),
          ];
        })}

        {isWTaxUiEnabled && (
          <td className="py-2 px-2 text-center">
            <Checkbox
              checked={draftLine.WTLiable !== false}
              onCheckedChange={(checked) => handleWTLiableChange(checked === true)}
              disabled={isLineDisabled}
            />
          </td>
        )}

        <LineUDFCells
          docType={config.type}
          line={draftLine}
          disabled={isLineDisabled}
          allowedFields={fieldAccess}
          fmsContext={Object.fromEntries(
            Object.entries(draftLine)
              .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
              .map(([k, v]) => [k, String(v)])
          )}
          onPatch={patchLine}
        />

        <GenericModal
          open={glAccountModalOpen}
          onClose={() => {
            setGlAccountModalOpen(false);
            setGlAccountSearch("");
          }}
          data={chartOfAccounts}
          onSelect={(value) => {
            const selectedAccount = chartOfAccounts.find((account: any) => account.Code === value);
            if (!selectedAccount) return;

            patchLine({
              AccountCode: selectedAccount.Code,
              AccountName: selectedAccount.Name,
              Description: selectedAccount.Name,
              ItemCode: selectedAccount.Code,
              ItemName: selectedAccount.Name,
            });

            setGlAccountModalOpen(false);
            setGlAccountSearch("");
          }}
          columns={glAccountColumns}
          title="Select G/L Account"
          onLoadMore={loadMoreChartOfAccounts}
          hasMore={chartOfAccountsHasMore}
          isLoading={chartOfAccountsLoading}
          onRetry={() => loadChartOfAccounts(glAccountSearch)}
          searchValue={glAccountSearch}
          onSearch={(value) => {
            setGlAccountSearch(value);
            debouncedLoadChartOfAccounts(value);
          }}
        />

        <GenericModal
          open={distModalOpen}
          onClose={() => setDistModalOpen(false)}
          onSelect={(val) => {
            patchLine({ [activeDistField]: val });
            setDistModalOpen(false);
          }}
          data={distRuleOptions}
          isLoading={distRulesLoading}
          columns={[
            { key: "Code", label: "Code" },
            { key: "Name", label: "Name" },
          ]}
          title="Select Distribution Rule"
          getSelectValue={(item) => item.Code}
        />

        <GenericModal
          open={projectModalOpen}
          onClose={() => setProjectModalOpen(false)}
          data={projects}
          onSelect={(value) => {
            const selectedProject = projects.find(
              (project: any) => project.Code === value || project.code === value
            );
            if (!selectedProject) return;

            patchLine({
              Project: selectedProject.Code || selectedProject.code || value,
            });
            setProjectModalOpen(false);
          }}
          columns={[
            { key: "Code", label: "Project Code" },
            { key: "Name", label: "Project Name" },
          ]}
          title="Select Project"
          getSelectValue={(item: any) => item.Code || item.code}
        />
      </>
    );
  }

  return (
    <>
      <td className="py-1 px-2 border-r border-neutral-200 text-center w-[48px]">
        {index + 1}
      </td>
      <td className="py-1 px-2 border-r border-neutral-200 text-center w-[40px]">
        <Button
          type="button"
          variant="ghost"
          className="h-6 w-6 p-0 hover:bg-red-100/10"
          onClick={() => removeLineByIndex(index)}
          disabled={isLineDisabled}
          title={isLineUpdateBlocked ? "Lines cannot be removed on financial documents in update mode" : isLineClosed ? "Line is closed" : "Remove line"}
        >
          <Trash
            className={`h-4 w-4 ${
              isLineDisabled
                ? "text-gray-400"
                : "text-red-500"
            }`}
          />
        </Button>
      </td>

      {isFieldVisible("ItemCode") && (
        <td className="px-2 py-1 w-[120px] truncate">
          <span className="font-medium">{line.ItemCode}</span>
        </td>
      )}

      {isFieldVisible("ItemName") && (
        <td className="px-2 py-1 w-[220px]">
          <span className="block text-left truncate">{draftLine.ItemName}</span>
        </td>
      )}

      {config.type === DocumentType.APInvoice && isFieldVisible("AccountCode") && (
        <td className="w-[160px]">
          <div className="flex items-center gap-1">
            <Input
              className="h-6 w-full bg-gray-100 text-left text-xs"
              value={draftLine.AccountCode || ""}
              disabled
              readOnly
            />
            <FieldLookupButton
              hasValue={Boolean(draftLine.AccountCode)}
              onSearch={() => setGlAccountModalOpen(true)}
              onClear={() => patchLine({ AccountCode: "", AccountName: "" })}
              disabled={!isFieldEnabled("AccountCode")}
            />
          </div>
        </td>
      )}

      {config.type === DocumentType.APInvoice && isFieldVisible("AccountName") && (
        <td className="w-[180px]">
          <Input
            className="h-6 w-full bg-gray-100 text-left text-xs"
            value={draftLine.AccountName || ""}
            disabled
            readOnly
          />
        </td>
      )}

      {config.type === DocumentType.PurchaseRequests && isFieldVisible("LineVendor") && (
        <td className="w-[160px]">
          <div className="flex items-center gap-1">
            <Input
              className="h-6 w-full bg-gray-100 text-left text-xs"
              value={draftLine.LineVendor || ""}
              disabled
              readOnly
            />
            <FieldLookupButton
              hasValue={Boolean(draftLine.LineVendor)}
              onSearch={() => setVendorDialogOpen(true)}
              onClear={() => patchLine({ LineVendor: "" })}
              disabled={!isFieldEnabled("LineVendor")}
            />
          </div>
        </td>
      )}

      {isFieldVisible("Quantity") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            value={draftLine.Quantity}
            onChange={(e) => {
              const val = Number(e.target.value);
              qtyGuard.track(val);
              setDraftLine({ ...draftLine, Quantity: val });
            }}
            onBlur={(e) => {
              const { ok, value } = qtyGuard.resolve(e.target.value);
              if (!ok) setDraftLine((prev) => ({ ...prev, Quantity: value }));
            }}
            disabled={!isFieldEnabled("Quantity")}
          />
        </td>
      )}

      {isFieldVisible("OnHand") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.OnHand ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("CommittedQty") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.CommittedQty ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("OrderedQty") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.OrderedQty ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {/* Order Qty: read-only reference column mirroring Quantity as originally
          ordered (Order/Request/Quotation/Return Request docs only - see
          documentFieldsConfig.ts). */}
      {isFieldVisible("OrderQuantity") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.Quantity ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("RemainingOpenQuantity") && (
        <td className="w-[100px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.RemainingOpenQuantity ?? draftLine.Quantity ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {/* Base Order Qty: read-only reference to the base document's quantity
          when this line was drawn from one (GRPO/Invoice/Credit Memo/Return docs
          only - see documentFieldsConfig.ts). Blank if manually created. */}
      {isFieldVisible("BaseQuantity") && (
        <td className="w-[100px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.BaseQuantity ?? ""}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("Price") && (
        <td className="w-[110px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            value={draftLine.Price}
            onChange={(e) => {
              const val = Number(e.target.value);
              setDraftLine({ ...draftLine, Price: val });
            }}
            disabled={!isFieldEnabled("Price")}
          />
        </td>
      )}

      {isFieldVisible("OpenAmount") && (
        <td className="w-[120px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            value={draftLine.OpenAmount ?? draftLine.LineTotal ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("DiscountPercent") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            min={0}
            max={100}
            value={draftLine.DiscountPercent || 0}
            onChange={(e) =>
              setDraftLine({
                ...draftLine,
                DiscountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
              })
            }
            disabled={!isFieldEnabled("DiscountPercent")}
          />
        </td>
      )}

      {isFieldVisible("TaxCode") && (
        <td className="w-[140px]">
          <CopyDownField
            disabled={!isFieldEnabled("TaxCode")}
            onCopyDown={() => copyFieldToLinesBelow(index, "TaxCode", draftLine.TaxCode)}
          >
            <Select
              value={draftLine.TaxCode || ""}
              disabled={!isFieldEnabled("TaxCode")}
              onValueChange={(val) =>
                setDraftLine({ ...draftLine, TaxCode: val })
              }
            >
              <SelectTrigger className="h-6 w-full text-xs">
                <SelectValue placeholder="Tax" />
              </SelectTrigger>
              <SelectContent>
                {freightsWithCharges?.map((grp: any) => {
                  const code = grp.Code || grp.code;
                  const name = grp.Name || grp.name;
                  return (
                    <SelectItem key={code} value={code} className="text-xs">
                      {code} - {name}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </CopyDownField>
        </td>
      )}

      {isFieldVisible("TaxAmount") && (
        <td className="w-[100px]">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            value={calculateLineTax(
              Number(draftLine.Quantity) || 0,
              Number(draftLine.Price) || 0,
              Number(draftLine.DiscountPercent) || 0,
              Number(draftLine.TaxRate) || 0
            )}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("WarehouseCode") && (
        <td className="w-[120px]">
          <CopyDownField
            disabled={!isFieldEnabled("WarehouseCode")}
            onCopyDown={() =>
              copyFieldToLinesBelow(index, "WarehouseCode", draftLine.WarehouseCode)
            }
          >
            <div className="flex items-center gap-1">
              <Input
                className="h-6 w-full bg-gray-100 text-center text-xs"
                value={draftLine.WarehouseCode || ""}
                disabled
                readOnly
              />
              <FieldLookupButton
                hasValue={Boolean(draftLine.WarehouseCode)}
                onSearch={() => setWhDialogOpen(true)}
                onClear={() => patchLine({ WarehouseCode: "", BPLid: undefined, OnHand: 0 })}
                disabled={!isFieldEnabled("WarehouseCode")}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {multiBranchEnabled && isFieldVisible("BPLid") && (
        <td className="w-[90px]">
          <Input
            className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed text-center text-[10px]"
            value={resolveBranchName(draftLine.BPLid, allBranches)}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("UoMCode") && (
        <td className="w-[100px]">
          <CopyDownField
            disabled={!isFieldEnabled("UoMCode")}
            onCopyDown={() =>
              copyFieldToLinesBelow(index, "UoMCode", draftLine.UoMCode)
            }
          >
            <div className="flex items-center gap-1">
              <Input
                className="h-6 w-full text-center bg-neutral-100"
                value={draftLine.UoMCode || ""}
                disabled
                readOnly
              />
              {/* {!isManualUom(draftLine.UoMCode) && ( */}
              {!isManualUom(draftLine.UoMCode, draftLine.UgpEntry) && (
                <FieldLookupButton
                  hasValue={Boolean(draftLine.UoMCode)}
                  onSearch={() => setUomDialogOpen(true)}
                  onClear={() => patchLine({ UoMCode: "", MeasureUnit: "" })}
                  disabled={!isFieldEnabled("UoMCode")}
                />
              )}
            </div>
          </CopyDownField>
        </td>
      )}

      {needsLineRequiredDateColumn && isFieldVisible("RequiredDate") && (
        <td className="w-[150px]">
          <Input
            type="date"
            className="h-6 w-full text-xs"
            value={draftLine.RequiredDate || ""}
            onChange={(e) => setDraftLine({ ...draftLine, RequiredDate: e.target.value })}
            onBlur={() => {
              patchLine({ RequiredDate: draftLine.RequiredDate });
              const headerRequiredDate = watch("RequiredDate");
              if (draftLine.RequiredDate && headerRequiredDate && draftLine.RequiredDate !== headerRequiredDate) {
                toast.warning(`Required Date for item ${line.ItemCode} does not match the header Required Date.`);
              }
            }}
            disabled={!isFieldEnabled("RequiredDate")}
          />
        </td>
      )}

      {isFieldVisible("LineTotal") && (
        <td className="w-[120px]">
          <Input
            className="h-6 w-full text-right"
            value={draftLine.LineTotal || 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("FreeText") && (
        <td className="w-[220px]">
          <Input
            className="h-6 w-full text-left"
            value={draftLine.FreeText || ""}
            onChange={(e) => setDraftLine({ ...draftLine, FreeText: e.target.value })}
            onBlur={() => patchLine({ FreeText: draftLine.FreeText })}
            disabled={!isFieldEnabled("FreeText")}
          />
        </td>
      )}

      {isFieldVisible("Project") && (
        <td className="w-[140px]">
          <CopyDownField
            disabled={!isFieldEnabled("Project")}
            onCopyDown={() => copyFieldToLinesBelow(index, "Project", draftLine.Project)}
          >
            <div className="flex items-center gap-1">
              <Input
                className="h-6 w-full bg-gray-100 text-left text-xs"
                value={draftLine.Project || ""}
                disabled
                readOnly
              />
              <FieldLookupButton
                hasValue={Boolean(draftLine.Project)}
                onSearch={() => {
                  loadProjects();
                  setProjectModalOpen(true);
                }}
                onClear={() => patchLine({ Project: "" })}
                disabled={!isFieldEnabled("Project")}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {isFieldVisible("Freight1Type") && (
        <td className="w-[140px]">
          <Select
            value={draftLine.Freight1Type || ""}
            onValueChange={(val) => {
              const selectedType = freightTypes?.find(
                (t: any) => t.ExpnsCode?.toString() === val
              );
              const updated = {
                ...draftLine,
                Freight1Type: val,
                Freight1TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "",
              };
              setDraftLine(updated);
              calculateAndUpdate(updated);
            }}
          >
            <SelectTrigger className="h-6 w-full text-xs">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              {freightTypes?.map((type: any) => (
                <SelectItem
                  key={type.ExpnsCode}
                  value={type.ExpnsCode?.toString()}
                  className="text-xs"
                >
                  {type.ExpnsName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible("Freight1LCAmount") && (
        <td className="w-[110px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            value={draftLine.Freight1LCAmount || 0}
            onChange={(e) =>
              setDraftLine({
                ...draftLine,
                Freight1LCAmount: Number(e.target.value),
              })
            }
            onBlur={() => calculateAndUpdate(draftLine)}
            disabled={!isFieldEnabled("Freight1LCAmount")}
          />
        </td>
      )}

      {isFieldVisible("Freight2Type") && (
        <td className="w-[140px]">
          <Select
            value={draftLine.Freight2Type || ""}
            onValueChange={(val) => {
              const selectedType = freightTypes?.find(
                (t: any) => t.ExpnsCode?.toString() === val
              );
              const updated = {
                ...draftLine,
                Freight2Type: val,
                Freight2TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "",
              };
              setDraftLine(updated);
              calculateAndUpdate(updated);
            }}
            disabled={!isFieldEnabled("Freight2Type")}
          >
            <SelectTrigger className="h-6 w-full text-xs">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              {freightTypes?.map((type: any) => (
                <SelectItem
                  key={type.ExpnsCode}
                  value={type.ExpnsCode?.toString()}
                  className="text-xs"
                >
                  {type.ExpnsName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible("Freight2LCAmount") && (
        <td className="w-[110px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            value={draftLine.Freight2LCAmount || 0}
            onChange={(e) =>
              setDraftLine({
                ...draftLine,
                Freight2LCAmount: Number(e.target.value),
              })
            }
            onBlur={() => calculateAndUpdate(draftLine)}
            disabled={!isFieldEnabled("Freight2LCAmount")}
          />
        </td>
      )}

      {isFieldVisible("Freight3Type") && (
        <td className="w-[140px]">
          <Select
            value={draftLine.Freight3Type || ""}
            onValueChange={(val) => {
              const selectedType = freightTypes?.find(
                (t: any) => t.ExpnsCode?.toString() === val
              );
              const updated = {
                ...draftLine,
                Freight3Type: val,
                Freight3TaxGroup: selectedType?.VatGroupI || selectedType?.VatGroupO || "",
              };
              setDraftLine(updated);
              calculateAndUpdate(updated);
            }}
            disabled={!isFieldEnabled("Freight3Type")}
          >
            <SelectTrigger className="h-6 w-full text-xs">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              {freightTypes?.map((type: any) => (
                <SelectItem
                  key={type.ExpnsCode}
                  value={type.ExpnsCode?.toString()}
                  className="text-xs"
                >
                  {type.ExpnsName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible("Freight3LCAmount") && (
        <td className="w-[110px]">
          <Input
            className="h-6 w-full text-right"
            type="number"
            value={draftLine.Freight3LCAmount || 0}
            onChange={(e) =>
              setDraftLine({
                ...draftLine,
                Freight3LCAmount: Number(e.target.value),
              })
            }
            onBlur={() => calculateAndUpdate(draftLine)}
            disabled={!isFieldEnabled("Freight3LCAmount")}
          />
        </td>
      )}

      {activeDimensions.flatMap((n) => {
        const costingField = costingCodeField(n);
        const cogsField = cogsCostingCodeField(n);
        return [
          isFieldVisible(costingField) && (
            <td className="w-[160px]" key={costingField}>
              <CopyDownField
                disabled={!isFieldEnabled(costingField)}
                onCopyDown={() =>
                  copyFieldToLinesBelow(index, costingField as any, (draftLine as any)[costingField])
                }
              >
                <div className="flex items-center gap-1">
                  <Input
                    className="h-6 w-full bg-gray-100 text-left text-xs"
                    value={(draftLine as any)[costingField] || ""}
                    disabled
                    readOnly
                  />
                  <FieldLookupButton
                    hasValue={Boolean((draftLine as any)[costingField])}
                    className="h-6 w-6"
                    onSearch={() => openDistModal(costingField, n)}
                    onClear={() => patchLine({ [costingField]: "" })}
                    disabled={!isFieldEnabled(costingField)}
                  />
                </div>
              </CopyDownField>
            </td>
          ),
          isFieldVisible(cogsField) && (
            <td className="w-[160px]" key={cogsField}>
              <CopyDownField
                disabled={!isFieldEnabled(cogsField)}
                onCopyDown={() =>
                  copyFieldToLinesBelow(index, cogsField as any, (draftLine as any)[cogsField])
                }
              >
                <div className="flex items-center gap-1">
                  <Input
                    className="h-6 w-full bg-gray-100 text-left text-xs"
                    value={(draftLine as any)[cogsField] || ""}
                    disabled
                    readOnly
                  />
                  <FieldLookupButton
                    hasValue={Boolean((draftLine as any)[cogsField])}
                    className="h-6 w-6"
                    onSearch={() => openDistModal(cogsField, n)}
                    onClear={() => patchLine({ [cogsField]: "" })}
                    disabled={!isFieldEnabled(cogsField)}
                  />
                </div>
              </CopyDownField>
            </td>
          ),
        ];
      })}

      {isWTaxUiEnabled && (
        <td className="py-2 px-2 text-center">
          <Checkbox
            checked={draftLine.WTLiable !== false}
            onCheckedChange={(checked) => handleWTLiableChange(checked === true)}
            disabled={isLineDisabled}
          />
        </td>
      )}

      <LineUDFCells
        docType={config.type}
        line={draftLine}
        disabled={isLineDisabled}
        allowedFields={fieldAccess}
        fmsContext={Object.fromEntries(
          Object.entries(draftLine)
            .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
            .map(([k, v]) => [k, String(v)])
        )}
        onPatch={patchLine}
      />

      <WarehouseSelectorDialog
        open={whDialogOpen}
        onClose={() => setWhDialogOpen(false)}
        onSelect={async (wh: any) => {
          const qtyInWhs = line.QtyInWhs || [];
          const whRecord = qtyInWhs.find(
            (w: any) => (w.WarehouseCode || w.warehouseCode) === wh.WhsCode
          );
          // Backend doesn't send per-warehouse Committed/Ordered - fall back to
          // the item's total across all warehouses so the column isn't always 0.
          const item = whRecord && whRecord.Committed === undefined && whRecord.Ordered === undefined
            ? await fetchItemByCode(line.ItemCode)
            : undefined;

          const updated = {
            ...draftLine,
            WarehouseCode: wh.WhsCode,
            BPLid: wh.BPLid,
            OnHand: whRecord ? whRecord.Qty ?? 0 : 0,
            CommittedQty: whRecord ? whRecord.Committed ?? (item as any)?.IsCommited ?? 0 : 0,
            OrderedQty: whRecord ? whRecord.Ordered ?? (item as any)?.OnOrder ?? 0 : 0,
          };

          setDraftLine(updated);
          updateLineByIndex(index, updated);
        }}
        itemCode={line.ItemCode}
        itemQtyInWhs={line.QtyInWhs}
      />

      <UoMSelectorDialog
        open={uomDialogOpen}
        onClose={() => setUomDialogOpen(false)}
        onSelect={(uom) => {
          patchLine({ UoMCode: uom.Code, MeasureUnit: uom.Name });
        }}
        ugpEntry={draftLine.UgpEntry}
      />

      <BusinessPartnerSelectorDialog
        open={vendorDialogOpen}
        onClose={() => setVendorDialogOpen(false)}
        onSelect={(bp) => {
          patchLine({ LineVendor: bp.CardCode });
          setVendorDialogOpen(false);
        }}
        cardType="cSupplier"
      />

      <GenericModal
        open={glAccountModalOpen}
        onClose={() => {
          setGlAccountModalOpen(false);
          setGlAccountSearch("");
        }}
        data={chartOfAccounts}
        onSelect={(value) => {
          const selectedAccount = chartOfAccounts.find((account: any) => account.Code === value);
          if (!selectedAccount) return;

          patchLine({
            AccountCode: selectedAccount.Code,
            AccountName: selectedAccount.Name,
          });

          setGlAccountModalOpen(false);
          setGlAccountSearch("");
        }}
        columns={glAccountColumns}
        title="Select G/L Account"
        onLoadMore={loadMoreChartOfAccounts}
        hasMore={chartOfAccountsHasMore}
        isLoading={chartOfAccountsLoading}
        onRetry={() => loadChartOfAccounts(glAccountSearch)}
        searchValue={glAccountSearch}
        onSearch={(value) => {
          setGlAccountSearch(value);
          debouncedLoadChartOfAccounts(value);
        }}
      />

      <GenericModal
        open={distModalOpen}
        onClose={() => setDistModalOpen(false)}
        onSelect={(val) => {
          patchLine({ [activeDistField]: val });
          setDistModalOpen(false);
        }}
        data={distRuleOptions}
        isLoading={distRulesLoading}
        columns={[
          { key: "Code", label: "Code" },
          { key: "Name", label: "Name" },
        ]}
        title="Select Distribution Rule"
        getSelectValue={(item) => item.Code}
      />

      <GenericModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        data={projects}
        onSelect={(value) => {
          const selectedProject = projects.find(
            (project: any) => project.Code === value || project.code === value
          );
          if (!selectedProject) return;

          patchLine({
            Project: selectedProject.Code || selectedProject.code || value,
          });
          setProjectModalOpen(false);
        }}
        columns={[
          { key: "Code", label: "Project Code" },
          { key: "Name", label: "Project Name" },
        ]}
        title="Select Project"
        getSelectValue={(item: any) => item.Code || item.code}
      />
    </>
  );
}
