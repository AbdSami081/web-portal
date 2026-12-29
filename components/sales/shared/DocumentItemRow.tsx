import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Settings, Trash } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { SalesDocumentLine } from "@/types/sales/salesDocuments.type";
import { WarehouseSelectorDialog } from "@/modals/WarehouseSelectorDialog";
import { UoMSelectorDialog } from "@/modals/UoMSelectorDialog";
import { GenericModal } from "@/modals/GenericModal";
import { fetchItemByCode } from "@/lib/sap/helpers/itemCacheHelper";
import { costingCodeField, cogsCostingCodeField } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached, type DistributionRule } from "@/api+/sap/master-data/distribution/distributionService";
import { useActiveDimensions } from "@/hooks/useActiveDimensions";
import {
  calculateFreightTax,
  calculateLineTax,
} from "@/utils/taxCalculations";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { useSalesDocConfig } from "./SalesDocumentLayout";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { isManualUom } from "@/utils/inventoryUom";
import { isPostedSalesDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import {
  resolveBranchForWarehouse,
  resolveBranchName,
} from "@/lib/sap/helpers/branchHelper";
import { useBranchStore } from "@/stores/useBranchStore";
import {
  LineUDFCells,
  LineCellFms,
} from "@/components/shared/LineUDFCells";
import { usePositiveField } from "@/lib/validation/usePositiveField";
import { useLineFmsAuto } from "@/hooks/useFMS";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { getBusinessPartnerProjects } from "@/api+/sap/BusinessPartner/BPService";
import { CopyDownField } from "@/components/shared/CopyDownField";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { Checkbox } from "@/components/ui/checkbox";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
interface Props {
  index: number;
  line: SalesDocumentLine;
  documentMode?: "items" | "service";
}

export function DocumentLineRow({
  index,
  line,
  documentMode = "items",
}: Props) {
  const { watch } = useFormContext();
  const config = useSalesDocConfig();
  const chartOfAccounts = useChartOfAccountsStore(
  (state) => state.chartOfAccounts
);
  const chartOfAccountsHasMore = useChartOfAccountsStore((state) => state.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((state) => state.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((state) => state.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((state) => state.loadMoreChartOfAccounts);

  const isService = documentMode === "service";

  const isFinancialDoc = isPostedSalesDocType(config.type);

  const docEntry = watch("DocEntry");
  const isEditMode = Boolean(docEntry && Number(docEntry) > 0);

  const isLineUpdateBlocked = isFinancialDoc && isEditMode;

  const isFieldEnabled = (fieldName: string) => {
    return (
      getFieldSettings(
        config.type,
        "linesFieds",
        fieldName
      ).enable !== false
    );
  };

  const fieldAccess = useSalesDocument(
    (state) => state.fieldAccess
  );

  const isFieldVisible = (fieldName: string) => {
    return (
      fieldAccess.includes(fieldName) &&
      getFieldSettings(
        config.type,
        "linesFieds",
        fieldName
      ).visible !== false
    );
  };

  const isLineClosed =
    line.IsClosed === "tYES" ||
    line.LineStatus === "bost_Close";

  const isLineDisabled =
    isLineClosed || isLineUpdateBlocked;

  const isCellEditable = (fieldName: string) =>
    isFieldEnabled(fieldName) && !isLineDisabled;

  const { updateLineByIndex, removeLineByIndex, copyFieldToLinesBelow } = useSalesDocument();

  const {
    freightsWithCharges,
    freightTypes,
    warehouses,
  } = useMasterDataStore();

  const { allBranches } = useBranchStore();

  const [draftLine, setDraftLine] =
    useState<SalesDocumentLine>(line);

  const [whDialogOpen, setWhDialogOpen] =
    useState(false);

  const [uomDialogOpen, setUomDialogOpen] =
    useState(false);

  const [distModalOpen, setDistModalOpen] =
    useState(false);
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

  const { multiBranchEnabled, SHandleWT, loaded: approvalSettingsLoaded } =
    useApprovalSettings();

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

  const qtyGuard = usePositiveField(
    "Quantity",
    line.Quantity
  );

  useLineFmsAuto(
    draftLine,
    (patch) => {
      setDraftLine((prev) => ({
        ...prev,
        ...patch,
      }));

      updateLineByIndex(
        index,
        patch as any
      );
    },
    isLineDisabled
  );

  const patchLine = (
    patch: { [key: string]: any }
  ) => {
    const updated = {
      ...draftLine,
      ...patch,
    };

    setDraftLine(updated);

    updateLineByIndex(
      index,
      patch as any
    );
  };

  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const isWTaxUiEnabled =
    approvalSettingsLoaded && SHandleWT !== "tNO" && bpSubjectToWithholdingTax === "boYES";

  // patchLine -> updateLineByIndex -> calculateTotals(), which itself re-syncs the
  // Withholding Tax Table's Base Amount for every row, so no separate recalc call is needed.
  const handleWTLiableChange = (checked: boolean) => {
    patchLine({ WTLiable: checked });
  };

  useEffect(() => {
    if (isService) return;

    if (
      !line.QtyInWhs ||
      line.QtyInWhs.length === 0
    ) {
      fetchItemByCode(line.ItemCode).then(
        (item) => {
          if (item?.QtyInWhs) {
            const qtyInWhs: any[] =
              item.QtyInWhs;

            const whsCode =
              line.WarehouseCode ||
              draftLine.WarehouseCode;

            const whRecord =
              qtyInWhs.find(
                (w: any) =>
                  (w.WarehouseCode ||
                    w.warehouseCode) ===
                  whsCode
              );

            const onHand = whRecord
              ? whRecord.Qty ??
                whRecord.qty ??
                0
              : 0;
            // Backend doesn't send per-warehouse Committed/Ordered - fall back
            // to the item's total across all warehouses so the column isn't
            // always 0.
            const committedQty = whRecord
              ? whRecord.Committed ??
                whRecord.committed ??
                (item as any)?.IsCommited ??
                0
              : 0;
            const orderedQty = whRecord
              ? whRecord.Ordered ??
                whRecord.ordered ??
                (item as any)?.OnOrder ??
                0
              : 0;

            updateLineByIndex(
              index,
              {
                QtyInWhs: qtyInWhs,
                OnHand: onHand,
                CommittedQty: committedQty,
                OrderedQty: orderedQty,
              }
            );
          }
        }
      );
    }
  }, [
    isService,
    line.ItemCode,
  ]);

  useEffect(() => {
    if (isService) return;

    const qtyInWhs =
      line.QtyInWhs || [];

    const whRecord =
      qtyInWhs.find(
        (w: any) =>
          (w.WarehouseCode ||
            w.warehouseCode) ===
          (
            line.WarehouseCode ||
            draftLine.WarehouseCode
          )
      );

    const currentOnHand =
      whRecord
        ? whRecord.Qty ??
          whRecord.qty ??
          0
        : 0;
    // Backend doesn't send per-warehouse Committed/Ordered - keep whatever is
    // already on the line (set from the item-level fallback when it was added
    // or loaded) instead of resetting it to 0 on every redraw.
    const currentCommittedQty =
      whRecord
        ? whRecord.Committed ??
          whRecord.committed ??
          line.CommittedQty ??
          0
        : line.CommittedQty ?? 0;
    const currentOrderedQty =
      whRecord
        ? whRecord.Ordered ??
          whRecord.ordered ??
          line.OrderedQty ??
          0
        : line.OrderedQty ?? 0;

    setDraftLine({
      ...line,
      OnHand: currentOnHand,
      CommittedQty: currentCommittedQty,
      OrderedQty: currentOrderedQty,
    });
  }, [
    line,
    index,
    isService,
  ]);

  useEffect(() => {
    if (isService) return;

    if (
      line.WarehouseCode &&
      line.BPLid === undefined
    ) {
      const branchId =
        resolveBranchForWarehouse(
          line.WarehouseCode,
          warehouses
        );

      if (branchId !== undefined) {
        updateLineByIndex(
          index,
          {
            BPLid: branchId,
          }
        );
      }
    }
  }, [
    isService,
    line.WarehouseCode,
    line.BPLid,
    warehouses,
  ]);
const glAccountData = [
  {
    Code: "400001",
    Name: "Sales Revenue",
  },
  {
    Code: "400002",
    Name: "Service Revenue",
  },
  {
    Code: "500001",
    Name: "General Expenses",
  },
];

const glAccountColumns = [
  {
    key: "Code",
    label: "G/L Account",
  },
  {
    key: "Name",
    label: "G/L Account Name",
  },
];
useEffect(() => {
  calculateAndUpdate(draftLine);
}, [
  draftLine.Quantity,
  draftLine.Price,
  draftLine.UnitPrice,

  draftLine.LineTotal,

  draftLine.DiscountPercent,
  draftLine.TaxCode,

  draftLine.Freight1LCAmount,
  draftLine.Freight1TaxGroup,

  draftLine.Freight2LCAmount,
  draftLine.Freight2TaxGroup,

  draftLine.Freight3LCAmount,
  draftLine.Freight3TaxGroup,

  freightsWithCharges,
]);
  const calculateAndUpdate = (
  lineData: SalesDocumentLine
) => {
  const discount =
    Number(lineData.DiscountPercent) || 0;

  const selectedTax =
    freightsWithCharges.find(
      (t: any) =>
        String(t.Code ?? t.code ?? "") ===
        String(lineData.TaxCode ?? "")
    );

  const taxRate =
    Number(selectedTax?.Rate) || 0;

  const f1 = calculateFreightTax(
    Number(lineData.Freight1LCAmount || 0),
    lineData.Freight1TaxGroup || "",
    freightsWithCharges
  );

  const f2 = calculateFreightTax(
    Number(lineData.Freight2LCAmount || 0),
    lineData.Freight2TaxGroup || "",
    freightsWithCharges
  );

  const f3 = calculateFreightTax(
    Number(lineData.Freight3LCAmount || 0),
    lineData.Freight3TaxGroup || "",
    freightsWithCharges
  );

  if (isService) {
    const serviceAmount =
      Number(lineData.LineTotal) || 0;

    const discountedAmount =
      serviceAmount *
      (1 - discount / 100);

    const serviceTax =
      (discountedAmount * taxRate) / 100;

    const freightTax =
      f1.taxAmount +
      f2.taxAmount +
      f3.taxAmount;

    const taxTotal = Number(
      (serviceTax + freightTax).toFixed(2)
    );

    const grossTotal = Number(
      (discountedAmount + taxTotal).toFixed(2)
    );

    const updatedLine = {
      ...lineData,

      TaxRate: taxRate,

      Freight1TaxRate: f1.rate,
      Freight1TaxLCAmount: Number(
        f1.taxAmount.toFixed(2)
      ),

      Freight2TaxRate: f2.rate,
      Freight2TaxLCAmount: Number(
        f2.taxAmount.toFixed(2)
      ),

      Freight3TaxRate: f3.rate,
      Freight3TaxLCAmount: Number(
        f3.taxAmount.toFixed(2)
      ),

      GrossTotal: grossTotal,
    };

    setDraftLine(updatedLine);

    updateLineByIndex(
      index,
      updatedLine
    );

    return;
  }

  const quantity =
    Number(lineData.Quantity) || 0;

  const price =
    Number(lineData.Price) || 0;

  const subtotal =
    quantity * price;

  const discounted =
    subtotal *
    (1 - discount / 100);

  const itemTax =
    (discounted * taxRate) / 100;

  const totalTax =
    itemTax +
    f1.taxAmount +
    f2.taxAmount +
    f3.taxAmount;

  const updatedLine = {
    ...lineData,

    TaxRate: taxRate,

    Freight1TaxRate: f1.rate,
    Freight1TaxLCAmount: f1.taxAmount,

    Freight2TaxRate: f2.rate,
    Freight2TaxLCAmount: f2.taxAmount,

    Freight3TaxRate: f3.rate,
    Freight3TaxLCAmount: f3.taxAmount,
  };

  updateLineByIndex(
    index,
    updatedLine
  );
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
      <td className="py-0.5 px-2 border-r border-neutral-100/10 text-center w-[48px]">
        {index + 1}
      </td>
      <td className="py-0.5 px-2 border-r border-neutral-100/10 text-center">
        <Button
          type="button"
          variant="ghost"
          className="h-6 w-6 p-0 hover:bg-red-100/10"
          onClick={() => removeLineByIndex(index)}
          disabled={isLineDisabled}
          title="Remove service"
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

{isFieldVisible("AccountCode") && (
  <td className="py-0.5 px-2">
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
      />

    </div>
  </td>
)}
      {isFieldVisible("AccountName") && (
        <td className="py-0.5 px-2">
          <Input
            className="h-8 w-full text-left bg-neutral-100"
            value={draftLine.AccountName || ""}
            disabled
            readOnly
          />
        </td>
      )}

     {isFieldVisible("Description") && (
  <td className="py-0.5 px-2">
    <Input
      className="h-8 w-full text-left bg-neutral-100"
      value={draftLine.Description || ""}
      onChange={(e) => {
        patchLine({
          Description: e.target.value,
        });
      }}
    />
  </td>
)}
 {isFieldVisible(
        "DiscountPercent"
      ) && (
        <td className="py-0.5 px-2">
          <div className="flex items-center gap-1">
            <Input
              name={`DocumentLines.${index}.DiscountPercent`}
              className="h-6 w-full text-right"
              type="number"
              step="any"
              min={0}
              max={100}
              disabled={
                !isCellEditable(
                  "DiscountPercent"
                )
              }
              value={
                draftLine.DiscountPercent ||
                0
              }
              onChange={(e) => {
                const val =
                  Math.min(
                    100,
                    Math.max(
                      0,
                      Number(
                        e.target
                          .value
                      ) || 0
                    )
                  );

                setDraftLine({
                  ...draftLine,
                  DiscountPercent:
                    val,
                });
              }}
            />

            <LineCellFms
              field="DiscountPercent"
              line={draftLine}
              onPatch={patchLine}
              disabled={
                !isCellEditable(
                  "DiscountPercent"
                )
              }
            />
          </div>
        </td>
      )}
 {isFieldVisible("TaxCode") && (
        <td className="py-0.5 px-2">
          <CopyDownField
            disabled={!isCellEditable("TaxCode")}
            onCopyDown={() => copyFieldToLinesBelow(index, "TaxCode", draftLine.TaxCode)}
          >
            <div className="flex items-center gap-1">
              <Select
                value={draftLine.TaxCode || ""}
                disabled={!isCellEditable("TaxCode")}
                onValueChange={(val) =>
                  patchLine({
                    TaxCode: val,
                  })
                }
              >
                <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
                  <SelectValue placeholder="Select Tax" />
                </SelectTrigger>

                <SelectContent>
                  {freightsWithCharges?.map((grp: any) => {
                    const code =
                      grp.Code || grp.code;

                    const name =
                      grp.Name || grp.name;

                    return (
                      <SelectItem
                        key={code}
                        value={code}
                        className="text-xs"
                      >
                        {code} - {name || code}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>

              <LineCellFms
                field="TaxCode"
                line={draftLine}
                onPatch={patchLine}
                disabled={!isCellEditable("TaxCode")}
              />
            </div>
          </CopyDownField>
        </td>
      )}

    {isFieldVisible("LineTotal") && (
  <td className="py-0.5 px-2">
    <Input
  type="number"
  step="any"
  className="h-6 w-full text-right bg-neutral-100"
  value={draftLine.LineTotal ?? ""}
  disabled={!isCellEditable("LineTotal")}
  onChange={(e) => {
    const value = Number(e.target.value) || 0;

    setDraftLine((prev) => ({
      ...prev,
      LineTotal: value,
    }));
  }}
/>
  </td>
)}
{isFieldVisible("OpenAmount") && (
  <td className="py-0.5 px-2">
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
{isFieldVisible(
        "TaxAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
          value={
  isService
    ? draftLine.TaxAmount ?? 0
    : calculateLineTax(
        Number(draftLine.Quantity) || 0,
        Number(draftLine.Price) || 0,
        Number(draftLine.DiscountPercent) || 0,
        Number(draftLine.TaxRate) || 0
      )
}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("Project") && (
        <td className="w-[140px]">
          <CopyDownField
            disabled={!isCellEditable("Project")}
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
                disabled={!isCellEditable("Project")}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {isFieldVisible(
        "Freight1Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight1Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight1Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight1Type:
                  val,
                Freight1TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight1LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight1LCAmount"
              )
            }
            value={
              draftLine.Freight1LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight1LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight2Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight2Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight2Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight2Type:
                  val,
                Freight2TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight2LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight2LCAmount"
              )
            }
            value={
              draftLine.Freight2LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight2LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight2TaxGroup"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight2TaxGroup ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight2TaxGroup"
              )
            }
            onValueChange={(val) =>
              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight2TaxGroup:
                    val,
                })
              )
            }
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Tax" />
            </SelectTrigger>
            <SelectContent>
              {freightsWithCharges?.map(
                (grp: any) => {
                  const code =
                    grp.Code || grp.code;
                  const name =
                    grp.Name || grp.name;
                  return (
                    <SelectItem
                      key={code}
                      value={code}
                      className="text-xs"
                    >
                      {code} - {name || code}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight3Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight3Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight3Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight3Type:
                  val,
                Freight3TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight3LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight3LCAmount"
              )
            }
            value={
              draftLine.Freight3LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight3LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight3TaxGroup"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight3TaxGroup ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight3TaxGroup"
              )
            }
            onValueChange={(val) =>
              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight3TaxGroup:
                    val,
                })
              )
            }
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Tax" />
            </SelectTrigger>
            <SelectContent>
              {freightsWithCharges?.map(
                (grp: any) => {
                  const code =
                    grp.Code || grp.code;
                  const name =
                    grp.Name || grp.name;
                  return (
                    <SelectItem
                      key={code}
                      value={code}
                      className="text-xs"
                    >
                      {code} - {name || code}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {activeDimensions.flatMap((n) => {
        const costingField = costingCodeField(n);
        const cogsField = cogsCostingCodeField(n);
        return [
          isFieldVisible(costingField) && (
            <td className="py-0.5 px-2 w-[160px]" key={costingField}>
              <CopyDownField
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
                  />
                </div>
              </CopyDownField>
            </td>
          ),
          isFieldVisible(cogsField) && (
            <td className="py-0.5 px-2 w-[160px]" key={cogsField}>
              <CopyDownField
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
                  />
                </div>
              </CopyDownField>
            </td>
          ),
        ];
      })}

      {isWTaxUiEnabled && (
        <td className="py-0.5 px-2 text-center">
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
            .filter(
              ([, v]) =>
                v !== null &&
                v !== undefined &&
                typeof v !== "object"
            )
            .map(([k, v]) => [
              k,
              String(v),
            ])
        )}
        onPatch={(patch) => {
          const updated = {
            ...draftLine,
            ...patch,
          };

          setDraftLine(updated);

          updateLineByIndex(
            index,
            updated
          );
        }}
      />

      <GenericModal
        open={distModalOpen}
        onClose={() => setDistModalOpen(false)}
        onSelect={(val) => {
          patchLine({
            [activeDistField]: val,
          });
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
  open={glAccountModalOpen}
  onClose={() => {
    setGlAccountModalOpen(false);
    setGlAccountSearch("");
  }}
  data={chartOfAccounts}
  onSelect={(value) => {
    const selectedAccount = chartOfAccounts.find(
      (account: any) => account.Code === value
    );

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
      <td className="py-0.5 px-2 border-r border-neutral-100/10 text-center w-[48px]">
        {index + 1}
      </td>
      <td className="py-0.5 px-2 border-r border-neutral-100/10 text-center">
        <Button
          type="button"
          variant="ghost"
          className="h-6 w-6 p-0 hover:bg-red-100/10"
          onClick={() =>
            removeLineByIndex(index)
          }
          disabled={isLineDisabled}
          title={
            isLineUpdateBlocked
              ? "Lines cannot be removed on financial documents in update mode"
              : isLineClosed
              ? "Line is closed"
              : "Remove line"
          }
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

      {isFieldVisible(
        "ItemCode"
      ) && (
        <td className="px-2 py-0.5">
          <span className="font-medium">
            {line.ItemCode}
          </span>
        </td>
      )}

      {isFieldVisible(
        "ItemName"
      ) && (
        <td className="px-2 py-0.5">
          <span className="block text-left">
            {draftLine.ItemName}
          </span>
        </td>
      )}

      {isFieldVisible(
        "Quantity"
      ) && (
        <td className="py-0.5 px-2">
          <div className="flex items-center gap-1">
            <Input
              name={`DocumentLines.${index}.Quantity`}
              className="h-6 w-full text-right"
              type="number"
              step="any"
              value={
                draftLine.Quantity
              }
              onChange={(e) => {
                const val =
                  Number(
                    e.target.value
                  );

                qtyGuard.track(
                  val
                );

                setDraftLine({
                  ...draftLine,
                  Quantity:
                    val,
                });
              }}
              onBlur={(e) => {
                const {
                  ok,
                  value,
                } =
                  qtyGuard.resolve(
                    e.target.value
                  );

                if (!ok) {
                  setDraftLine(
                    (prev) => ({
                      ...prev,
                      Quantity:
                        value,
                    })
                  );
                }
              }}
              disabled={
                !isCellEditable(
                  "Quantity"
                )
              }
            />

            <LineCellFms
              field="Quantity"
              line={draftLine}
              onPatch={patchLine}
              disabled={
                !isCellEditable(
                  "Quantity"
                )
              }
            />
          </div>
        </td>
      )}

      {isFieldVisible(
        "OnHand"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            name={`DocumentLines.${index}.OnHand`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={
              draftLine.OnHand ??
              0
            }
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("CommittedQty") && (
        <td className="py-2 px-2">
          <Input
            name={`DocumentLines.${index}.CommittedQty`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.CommittedQty ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("OrderedQty") && (
        <td className="py-2 px-2">
          <Input
            name={`DocumentLines.${index}.OrderedQty`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.OrderedQty ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {/* Order Qty: read-only reference column mirroring Quantity as originally
          ordered (Quotation/Order/Return Request docs only - see
          documentFieldsConfig.ts). */}
      {isFieldVisible("OrderQuantity") && (
        <td className="py-2 px-2">
          <Input
            name={`DocumentLines.${index}.OrderQuantity`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.Quantity ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible("RemainingOpenQuantity") && (
        <td className="py-0.5 px-2">
          <Input
            name={`DocumentLines.${index}.RemainingOpenQuantity`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.RemainingOpenQuantity ?? draftLine.Quantity ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {/* Base Order Qty: read-only reference to the base document's quantity when
          this line was drawn from one (Delivery/Invoice/Credit Memo/Return docs
          only - see documentFieldsConfig.ts). Blank if manually created. */}
      {isFieldVisible("BaseQuantity") && (
        <td className="py-2 px-2">
          <Input
            name={`DocumentLines.${index}.BaseQuantity`}
            className="h-6 w-full text-right bg-neutral-100"
            type="number"
            value={draftLine.BaseQuantity ?? ""}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible(
        "Price"
      ) && (
        <td className="py-0.5 px-2">
          <div className="flex items-center gap-1">
            <Input
              name={`DocumentLines.${index}.Price`}
              className="h-6 w-full text-right"
              type="number"
              step="any"
              min={0}
              disabled={
                !isCellEditable(
                  "Price"
                )
              }
              value={
                draftLine.Price
              }
              onChange={(e) => {
                const val =
                  Number(
                    e.target.value
                  );

                setDraftLine({
                  ...draftLine,
                  Price: val,
                });
              }}
            />

            <LineCellFms
              field="Price"
              line={draftLine}
              onPatch={patchLine}
              disabled={
                !isCellEditable(
                  "Price"
                )
              }
            />
          </div>
        </td>
      )}

      {isFieldVisible("OpenAmount") && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            value={draftLine.OpenAmount ?? draftLine.LineTotal ?? 0}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible(
        "DiscountPercent"
      ) && (
        <td className="py-0.5 px-2">
          <div className="flex items-center gap-1">
            <Input
              name={`DocumentLines.${index}.DiscountPercent`}
              className="h-6 w-full text-right"
              type="number"
              step="any"
              min={0}
              max={100}
              disabled={
                !isCellEditable(
                  "DiscountPercent"
                )
              }
              value={
                draftLine.DiscountPercent ||
                0
              }
              onChange={(e) => {
                const val =
                  Math.min(
                    100,
                    Math.max(
                      0,
                      Number(
                        e.target
                          .value
                      ) || 0
                    )
                  );

                setDraftLine({
                  ...draftLine,
                  DiscountPercent:
                    val,
                });
              }}
            />

            <LineCellFms
              field="DiscountPercent"
              line={draftLine}
              onPatch={patchLine}
              disabled={
                !isCellEditable(
                  "DiscountPercent"
                )
              }
            />
          </div>
        </td>
      )}

      {isFieldVisible(
        "TaxCode"
      ) && (
        <td className="py-0.5 px-2">
          <CopyDownField
            disabled={!isCellEditable("TaxCode")}
            onCopyDown={() => copyFieldToLinesBelow(index, "TaxCode", draftLine.TaxCode)}
          >
            <div className="flex items-center gap-1">
              <Select
                value={
                  draftLine.TaxCode ||
                  ""
                }
                disabled={
                  !isCellEditable(
                    "TaxCode"
                  )
                }
                onValueChange={(val) =>
                  patchLine({
                    TaxCode: val,
                  })
                }
              >
                <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
                  <SelectValue placeholder="Select Tax" />
                </SelectTrigger>

                <SelectContent>
                  {freightsWithCharges?.map(
                    (grp: any) => {
                      const code =
                        grp.Code ||
                        grp.code;

                      const name =
                        grp.Name ||
                        grp.name;

                      return (
                        <SelectItem
                          key={code}
                          value={code}
                          className="text-xs"
                        >
                          {code} -{" "}
                          {name ||
                            code}
                        </SelectItem>
                      );
                    }
                  )}
                </SelectContent>
              </Select>

              <LineCellFms
                field="TaxCode"
                line={draftLine}
                onPatch={patchLine}
                disabled={
                  !isCellEditable(
                    "TaxCode"
                  )
                }
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {isFieldVisible(
        "TaxAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right bg-neutral-100"
            value={calculateLineTax(
              Number(
                draftLine.Quantity
              ) || 0,
              Number(
                draftLine.Price
              ) || 0,
              Number(
                draftLine.DiscountPercent
              ) || 0,
              Number(
                draftLine.TaxRate
              ) || 0
            )}
            disabled
            readOnly
          />
        </td>
      )}

      {isFieldVisible(
        "WarehouseCode"
      ) && (
        <td className="py-0.5 px-2">
          <CopyDownField
            disabled={!isCellEditable("WarehouseCode")}
            onCopyDown={() =>
              copyFieldToLinesBelow(index, "WarehouseCode", draftLine.WarehouseCode)
            }
          >
            <div className="flex items-center gap-1 w-full justify-center">
              <Input
                className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed text-center text-[10px]"
                value={
                  draftLine.WarehouseCode ||
                  ""
                }
                disabled
                readOnly
              />

              <FieldLookupButton
                hasValue={Boolean(draftLine.WarehouseCode)}
                onSearch={() => setWhDialogOpen(true)}
                onClear={() => patchLine({ WarehouseCode: "", BPLid: undefined, OnHand: 0 })}
                disabled={!isCellEditable("WarehouseCode")}
              />

              <LineCellFms
                field="WarehouseCode"
                line={draftLine}
                onPatch={patchLine}
                disabled={
                  !isCellEditable(
                    "WarehouseCode"
                  )
                }
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {multiBranchEnabled &&
        isFieldVisible(
          "BPLid"
        ) && (
          <td className="py-0.5 px-2">
            <Input
              className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed text-center text-[10px]"
              value={resolveBranchName(
                draftLine.BPLid,
                allBranches
              )}
              disabled
              readOnly
            />
          </td>
        )}

     {isFieldVisible(
        "UoMCode"
      ) && (
        <td className="py-0.5 px-2">
          <CopyDownField
            disabled={!isCellEditable("UoMCode")}
            onCopyDown={() => copyFieldToLinesBelow(index, "UoMCode", draftLine.UoMCode)}
          >
            <div className="flex items-center gap-1">
              <Input
                className="h-6 w-full text-center bg-neutral-100"
                value={
                  draftLine.UoMCode ||
                  ""
                }
                disabled
                readOnly
              />

              {/* {!isManualUom(
                draftLine.UoMCode
              ) && ( */}
              {!isManualUom(draftLine.UoMCode, draftLine.UgpEntry) && (
                <FieldLookupButton
                  hasValue={Boolean(draftLine.UoMCode)}
                  onSearch={() => setUomDialogOpen(true)}
                  onClear={() => patchLine({ UoMCode: "", MeasureUnit: "" })}
                  disabled={!isCellEditable("UoMCode")}
                />
              )}

              <LineCellFms
                field="UoMCode"
                line={draftLine}
                onPatch={patchLine}
                disabled={
                  !isCellEditable(
                    "UoMCode"
                  )
                }
              />
            </div>
          </CopyDownField>
        </td>
      )}

       {isFieldVisible(
        "UoMName"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-center bg-neutral-100"
            value={
              !draftLine.UoMCode ||
              draftLine.UoMCode ===
                "-1"
                ? ""
                : draftLine.MeasureUnit ||
                  getUoMName(
                    draftLine.UoMCode
                  ) ||
                  ""
            }
            disabled
            readOnly
          />
        </td>
      )} 

      {isFieldVisible(
        "LineTotal"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            value={
              draftLine.LineTotal ||
              0
            }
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
            disabled={!isCellEditable("FreeText")}
          />
        </td>
      )}

      {isFieldVisible("Project") && (
        <td className="w-[140px]">
          <CopyDownField
            disabled={!isCellEditable("Project")}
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
                disabled={!isCellEditable("Project")}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {isFieldVisible(
        "Freight1Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight1Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight1Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight1Type:
                  val,
                Freight1TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight1LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight1LCAmount"
              )
            }
            value={
              draftLine.Freight1LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight1LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight2Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight2Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight2Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight2Type:
                  val,
                Freight2TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight2LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight2LCAmount"
              )
            }
            value={
              draftLine.Freight2LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight2LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight2TaxGroup"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight2TaxGroup ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight2TaxGroup"
              )
            }
            onValueChange={(val) =>
              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight2TaxGroup:
                    val,
                })
              )
            }
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Tax" />
            </SelectTrigger>
            <SelectContent>
              {freightsWithCharges?.map(
                (grp: any) => {
                  const code =
                    grp.Code || grp.code;
                  const name =
                    grp.Name || grp.name;
                  return (
                    <SelectItem
                      key={code}
                      value={code}
                      className="text-xs"
                    >
                      {code} - {name || code}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight3Type"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight3Type ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight3Type"
              )
            }
            onValueChange={(val) => {
              const selectedType =
                freightTypes?.find(
                  (t: any) =>
                    t.ExpnsCode?.toString() ===
                    val
                );

              const defaultTax =
                selectedType?.VatGroupO ||
                "";

              const updated = {
                ...draftLine,
                Freight3Type:
                  val,
                Freight3TaxGroup:
                  defaultTax,
              };

              setDraftLine(
                updated
              );

              calculateAndUpdate(
                updated
              );
            }}
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>

            <SelectContent>
              {freightTypes?.map(
                (type: any) => {
                  const code =
                    type.ExpnsCode;

                  const name =
                    type.ExpnsName;

                  return (
                    <SelectItem
                      key={code}
                      value={code?.toString()}
                      className="text-xs"
                    >
                      {name}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {isFieldVisible(
        "Freight3LCAmount"
      ) && (
        <td className="py-0.5 px-2">
          <Input
            className="h-6 w-full text-right"
            type="number"
            step="any"
            disabled={
              !isCellEditable(
                "Freight3LCAmount"
              )
            }
            value={
              draftLine.Freight3LCAmount ||
              0
            }
            onChange={(e) => {
              const value =
                Number(
                  e.target.value
                );

              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight3LCAmount:
                    value,
                })
              );
            }}
            onBlur={() =>
              calculateAndUpdate(
                draftLine
              )
            }
          />
        </td>
      )}

      {isFieldVisible(
        "Freight3TaxGroup"
      ) && (
        <td className="py-0.5 px-2">
          <Select
            value={
              draftLine.Freight3TaxGroup ||
              ""
            }
            disabled={
              !isCellEditable(
                "Freight3TaxGroup"
              )
            }
            onValueChange={(val) =>
              setDraftLine(
                (prev) => ({
                  ...prev,
                  Freight3TaxGroup:
                    val,
                })
              )
            }
          >
            <SelectTrigger className="h-6 w-full border rounded px-2 text-xs">
              <SelectValue placeholder="Select Tax" />
            </SelectTrigger>
            <SelectContent>
              {freightsWithCharges?.map(
                (grp: any) => {
                  const code =
                    grp.Code || grp.code;
                  const name =
                    grp.Name || grp.name;
                  return (
                    <SelectItem
                      key={code}
                      value={code}
                      className="text-xs"
                    >
                      {code} - {name || code}
                    </SelectItem>
                  );
                }
              )}
            </SelectContent>
          </Select>
        </td>
      )}

      {activeDimensions.flatMap((n) => {
        const costingField = costingCodeField(n);
        const cogsField = cogsCostingCodeField(n);
        return [
          isFieldVisible(costingField) && (
            <td className="py-0.5 px-2 w-[160px]" key={costingField}>
              <CopyDownField
                disabled={!isCellEditable(costingField)}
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
                    disabled={!isCellEditable(costingField)}
                  />
                </div>
              </CopyDownField>
            </td>
          ),
          isFieldVisible(cogsField) && (
            <td className="py-0.5 px-2 w-[160px]" key={cogsField}>
              <CopyDownField
                disabled={!isCellEditable(cogsField)}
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
                    disabled={!isCellEditable(cogsField)}
                  />
                </div>
              </CopyDownField>
            </td>
          ),
        ];
      })}

      {isWTaxUiEnabled && (
        <td className="py-0.5 px-2 text-center">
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
        allowedFields={
          fieldAccess
        }
        fmsContext={Object.fromEntries(
          Object.entries(
            draftLine
          )
            .filter(
              ([, v]) =>
                v !== null &&
                v !==
                  undefined &&
                typeof v !==
                  "object"
            )
            .map(
              ([k, v]) => [
                k,
                String(v),
              ]
            )
        )}
        onPatch={(patch) => {
          const updated = {
            ...draftLine,
            ...patch,
          };

          setDraftLine(
            updated
          );

          updateLineByIndex(
            index,
            updated
          );
        }}
      />

      <WarehouseSelectorDialog
        open={whDialogOpen}
        onClose={() =>
          setWhDialogOpen(
            false
          )
        }
        onSelect={async (wh: any) => {
          const qtyInWhs =
            line.QtyInWhs ||
            [];

          const whRecord =
            qtyInWhs.find(
              (w: any) =>
                (w.WarehouseCode ||
                  w.warehouseCode) ===
                wh.WhsCode
            );

          // Backend doesn't send per-warehouse Committed/Ordered - fall back to
          // the item's total across all warehouses so the column isn't always 0.
          const item =
            whRecord && whRecord.Committed === undefined && whRecord.Ordered === undefined
              ? await fetchItemByCode(line.ItemCode)
              : undefined;

          const whOnHand =
            whRecord
              ? whRecord.Qty ??
                whRecord.qty ??
                0
              : 0;
          const whCommittedQty =
            whRecord
              ? whRecord.Committed ??
                whRecord.committed ??
                (item as any)?.IsCommited ??
                0
              : 0;
          const whOrderedQty =
            whRecord
              ? whRecord.Ordered ??
                whRecord.ordered ??
                (item as any)?.OnOrder ??
                0
              : 0;

          const updated = {
            ...draftLine,
            WarehouseCode:
              wh.WhsCode,
            BPLid:
              wh.BPLid,
            OnHand:
              whOnHand,
            CommittedQty:
              whCommittedQty,
            OrderedQty:
              whOrderedQty,
          };

          setDraftLine(
            updated
          );

          updateLineByIndex(
            index,
            updated
          );
        }}
        itemCode={
          line.ItemCode
        }
        itemQtyInWhs={
          line.QtyInWhs
        }
      />

      <UoMSelectorDialog
        open={uomDialogOpen}
        onClose={() =>
          setUomDialogOpen(
            false
          )
        }
        onSelect={(uom) => {
          patchLine({
            UoMCode: uom.Code,
            MeasureUnit:
              uom.Name,
          });
        }}
        ugpEntry={draftLine.UgpEntry}
      />

      <GenericModal
        open={distModalOpen}
        onClose={() =>
          setDistModalOpen(
            false
          )
        }
        onSelect={(val) => {
          patchLine({
            [activeDistField]: val,
          });

          setDistModalOpen(
            false
          );
        }}
        data={distRuleOptions}
        isLoading={distRulesLoading}
        columns={[
          {
            key: "Code",
            label: "Code",
          },
          {
            key: "Name",
            label: "Name",
          },
        ]}
        title="Select Distribution Rule"
        getSelectValue={(item) =>
          item.Code
        }
      />

      <GenericModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        data={projects}
        isLoading={projectsLoading}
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
