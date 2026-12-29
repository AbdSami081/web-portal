"use client";
import { KeyboardEvent, useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash } from "lucide-react";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { useFormContext } from "react-hook-form";
import { InventoryDocumentLine } from "@/types/inventory/inventory.type";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { WarehouseSelectorDialog } from "@/modals/WarehouseSelectorDialog";
import { BinLocationSelectorDialog } from "@/modals/BinLocationSelectorDialog";
import { UoMSelectorDialog } from "@/modals/UoMSelectorDialog";
import { UoMGroupSelectorDialog } from "@/modals/UoMGroupSelectorDialog";
import { Warehouse } from "@/types/warehouse/warehouse";
import { fetchItemByCode } from "@/lib/sap/helpers/itemCacheHelper";
import { normalizeInventoryUom, isManualUom } from "@/utils/inventoryUom";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { useUoMStore } from "@/stores/useUoMStore";
import { resolveBranchForWarehouse, resolveBranchName } from "@/lib/sap/helpers/branchHelper";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { useBranchStore } from "@/stores/useBranchStore";
import { LineUDFCells } from "@/components/shared/LineUDFCells";
import { useInvDocConfig } from "./InvDocumentLayout";
import { DocumentType } from "@/types/master/DocumentType";
import { usePositiveField } from "@/lib/validation/usePositiveField";
import { useLineFmsAuto } from "@/hooks/useFMS";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { getBusinessPartnerProjects } from "@/api+/sap/BusinessPartner/BPService";
import { GenericModal } from "@/modals/GenericModal";
import { CopyDownField } from "@/components/shared/CopyDownField";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { costingCodeField, cogsCostingCodeField } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached, type DistributionRule } from "@/api+/sap/master-data/distribution/distributionService";
import { useActiveDimensions } from "@/hooks/useActiveDimensions";

const glAccountColumns = [
  { key: "Code", label: "G/L Account" },
  { key: "Name", label: "Name" },
];

interface Props {
  index: number;
  line: InventoryDocumentLine;
  isGoodIssue?: boolean;
}

export function InvDocumentLineRow({ index, line, isGoodIssue = false }: Props) {
  const { watch } = useFormContext();
  const updateLineByIndex = useInventoryDocument((s) => s.updateLineByIndex);
  const removeLine = useInventoryDocument((s) => s.removeLine);
  const copyFieldToLinesBelow = useInventoryDocument((s) => s.copyFieldToLinesBelow);
  const fieldAccess = useInventoryDocument((s) => s.fieldAccess);
  const isFieldVisible = (f: string) => fieldAccess.includes(f);
  const getUoMGroupName = useUoMStore((s) => s.getUoMGroupName);
  const warehouses = useMasterDataStore((s) => s.warehouses);
  const allBranches = useBranchStore((s) => s.allBranches);
  const invConfig = useInvDocConfig();
  const [draftLine, setDraftLine] = useState<InventoryDocumentLine>(line);
  const { multiBranchEnabled } = useApprovalSettings();
  const qtyGuard = usePositiveField("Quantity", line.Quantity);
  const [isWhsModalOpen, setIsWhsModalOpen] = useState(false);
  const [isBinModalOpen, setIsBinModalOpen] = useState(false);
  const [whsMode, setWhsMode] = useState<"from" | "to">("from");
  const [uomDialogOpen, setUomDialogOpen] = useState(false);
  const [uomGroupDialogOpen, setUomGroupDialogOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const chartOfAccounts = useChartOfAccountsStore((s) => s.chartOfAccounts);
  const chartOfAccountsHasMore = useChartOfAccountsStore((s) => s.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((s) => s.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((s) => s.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((s) => s.loadMoreChartOfAccounts);

  // Good Issue only, always visible - deliberately not gated by Field Access.
  const activeDimensions = useActiveDimensions();
  const [distModalOpen, setDistModalOpen] = useState(false);
  const [activeDistField, setActiveDistField] = useState("");
  const [distRuleOptions, setDistRuleOptions] = useState<DistributionRule[]>([]);
  const [distRulesLoading, setDistRulesLoading] = useState(false);

  const openDistModal = async (field: string, dimension: number) => {
    setActiveDistField(field);
    setDistModalOpen(true);
    setDistRulesLoading(true);
    try {
      setDistRuleOptions(await getDistributionRulesCached(dimension));
    } finally {
      setDistRulesLoading(false);
    }
  };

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

  const isProjectVisible =
    isFieldVisible("Project") && getFieldSettings(invConfig.type, "linesFieds", "Project").visible !== false;
  const isProjectEnabled = getFieldSettings(invConfig.type, "linesFieds", "Project").enable !== false;
  const fetchedItemRef = useRef<string | null>(null);
  const bplBackfilledRef = useRef(false);

  const docStatus = watch("DocStatus") || "bost_Open";
  const isClosed = docStatus === "bost_Close";
  const docEntry = watch("DocEntry");
  const isEditMode = Boolean(docEntry && Number(docEntry) > 0);
  const isGoodReceipt = invConfig.type === DocumentType.GoodsReceipt;
  const isPostedLineLocked = isGoodIssue || isGoodReceipt;
  const isRowLocked = isClosed || (isPostedLineLocked && isEditMode);

  // Fetch QtyInWhs from Item API if not present on the line (e.g. when loading existing documents)
  useEffect(() => {
    if (!line.ItemCode) return;
    if (line.QtyInWhs && line.QtyInWhs.length > 0) return;
    if (fetchedItemRef.current === line.ItemCode) return;
    fetchedItemRef.current = line.ItemCode;

    fetchItemByCode(line.ItemCode).then((item) => {
      if (item?.QtyInWhs) {
        const qtyInWhs: any[] = item.QtyInWhs;
        const fromWhs = line.FromWhsCode;
        const whRecord = qtyInWhs.find(
          (w: any) => (w.WarehouseCode || w.warehouseCode || w.WhsCode) === fromWhs
        );
        const onHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
        // Backend doesn't send per-warehouse Committed/Ordered - fall back to the
        // item's total across all warehouses so the column isn't always 0.
        const committedQty = whRecord ? (whRecord.Committed ?? whRecord.committed ?? (item as any).IsCommited ?? 0) : 0;
        const orderedQty = whRecord ? (whRecord.Ordered ?? whRecord.ordered ?? (item as any).OnOrder ?? 0) : 0;
        updateLineByIndex(index, {
          QtyInWhs: qtyInWhs,
          OnHand: onHand,
          CommittedQty: committedQty,
          OrderedQty: orderedQty,
          ManSerNum: item.ManSerNum,
          ManBtchNum: item.ManBtchNum,
        });
      }
    });
  }, [line.ItemCode, line.FromWhsCode, index, updateLineByIndex]);

  useEffect(() => {
    setDraftLine(line);
  }, [
    line.ItemCode,
    line.Dscription,
    line.Quantity,
    line.FromWhsCode,
    line.WhsCode,
    line.BPLid,
    line.OnHand,
    line.CommittedQty,
    line.OrderedQty,
    line.UoMCode,
    line.MeasureUnit,
  ]);

  const saveRow = (updatedLine = draftLine) => {
    updateLineByIndex(index, updatedLine);
  };

  const patchLine = (patch: Record<string, any>) => {
    const updated = { ...draftLine, ...patch };
    setDraftLine(updated as InventoryDocumentLine);
    updateLineByIndex(index, updated);
  };
  useLineFmsAuto(draftLine, patchLine, isClosed);

  const stopEnterSubmit = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveRow();
    }
  };

  const handleWhsSelect = async (wh: Warehouse) => {
    let updated: InventoryDocumentLine;
    if (whsMode === "from") {
      const qtyInWhs = line.QtyInWhs || [];
      const whRecord = qtyInWhs.find(
        (w: any) => (w.WarehouseCode || w.warehouseCode || w.WhsCode) === wh.WhsCode
      );
      const whOnHand = whRecord ? (whRecord.Qty ?? whRecord.qty ?? 0) : 0;
      // Backend doesn't send per-warehouse Committed/Ordered - fall back to the
      // item's total across all warehouses so the column isn't always 0.
      const item = whRecord && (whRecord.Committed === undefined && whRecord.Ordered === undefined)
        ? await fetchItemByCode(line.ItemCode)
        : undefined;
      const whCommittedQty = whRecord ? (whRecord.Committed ?? whRecord.committed ?? (item as any)?.IsCommited ?? 0) : 0;
      const whOrderedQty = whRecord ? (whRecord.Ordered ?? whRecord.ordered ?? (item as any)?.OnOrder ?? 0) : 0;
      updated = {
        ...draftLine,
        FromWhsCode: wh.WhsCode,
        OnHand: whOnHand,
        CommittedQty: whCommittedQty,
        OrderedQty: whOrderedQty,
      };
    } else {
      updated = { ...draftLine, WhsCode: wh.WhsCode, BPLid: wh.BPLid };
    }
    setDraftLine(updated);
    saveRow(updated);
  };

  useEffect(() => {
    if (!bplBackfilledRef.current && line.ItemCode && line.WhsCode && line.BPLid === undefined && warehouses.length > 0) {
      const branchId = resolveBranchForWarehouse(line.WhsCode, warehouses);
      if (branchId !== undefined) {
        bplBackfilledRef.current = true;
        updateLineByIndex(index, { BPLid: branchId });
      }
    }
  }, [line.ItemCode, line.WhsCode, line.BPLid, warehouses, index, updateLineByIndex]);

  return (
    <>
      <td className="py-2 px-2 border-r border-neutral-100/10 text-center w-[48px]">
        {index + 1}
      </td>
      <td className="py-2 px-2 border-r border-neutral-100/10 text-center w-[60px]">
        <Button
          type="button"
          variant="ghost"
          className="h-6 w-6 p-0 hover:bg-red-100/10"
          onClick={() => removeLine(index)}
          disabled={isRowLocked}
        >
          <Trash className={`h-4 w-4 ${isRowLocked ? "text-gray-500" : "text-red-500"}`} />
        </Button>
      </td>

      {/* Item Code */}
      {isFieldVisible("ItemCode") && (
      <td className="py-2 px-4">
        <span className="block w-full truncate font-medium">{line.ItemCode}</span>
      </td>
      )}

      {/* Description */}
      {isFieldVisible("Dscription") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full"
          value={draftLine.Dscription || ""}
          onChange={(e) => setDraftLine({ ...draftLine, Dscription: e.target.value })}
          onKeyDown={stopEnterSubmit}
          onBlur={() => saveRow()}
          disabled={isRowLocked}
        />
      </td>
      )}

      {/* From Warehouse */}
      {!isGoodIssue && isFieldVisible("FromWhsCode") && (
        <td className="py-2 px-4">
          <CopyDownField
            disabled={isRowLocked}
            onCopyDown={() => copyFieldToLinesBelow(index, "FromWhsCode", draftLine.FromWhsCode)}
          >
            <div className="flex items-center gap-1 w-full">
              <Input
                className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed"
                value={draftLine.FromWhsCode || ""}
                disabled
              />
              <FieldLookupButton
                hasValue={Boolean(draftLine.FromWhsCode)}
                onSearch={() => {
                  setWhsMode("from");
                  setIsWhsModalOpen(true);
                }}
                onClear={() => {
                  const updated = { ...draftLine, FromWhsCode: "", OnHand: 0 };
                  setDraftLine(updated);
                  saveRow(updated);
                }}
                disabled={isRowLocked}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {/* Warehouse (To Warehouse for transfers; single warehouse for Good Issue) */}
      {isFieldVisible("WhsCode") && (
      <td className="py-2 px-4">
        <CopyDownField
          disabled={isRowLocked}
          onCopyDown={() => copyFieldToLinesBelow(index, "WhsCode", draftLine.WhsCode)}
        >
          <div className="flex items-center gap-1 w-full">
            <Input
              className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed"
              value={draftLine.WhsCode || ""}
              disabled
            />
            <FieldLookupButton
              hasValue={Boolean(draftLine.WhsCode)}
              onSearch={() => {
                setWhsMode("to");
                setIsWhsModalOpen(true);
              }}
              onClear={() => {
                const updated = { ...draftLine, WhsCode: "", BPLid: undefined };
                setDraftLine(updated);
                saveRow(updated);
              }}
              disabled={isRowLocked}
            />
          </div>
        </CopyDownField>
      </td>
      )}

      {/* Bin Location: simple manual text field, available across the whole
          Inventory module. SAP's full bin allocation (bin-list lookup, splitting
          qty across bins) needs a new backend endpoint that doesn't exist yet,
          so this just captures a bin code as typed. The search icon opens a
          locally-maintained bin list (no SAP bin-master endpoint exists) so
          previously used bin codes can be picked instead of retyped. */}
      {isFieldVisible("FromBinLoc") && (
      <td className="py-2 px-4">
        <div className="flex items-center gap-1 w-full">
          <Input
            className="h-6 w-full"
            value={draftLine.FromBinLoc || ""}
            onChange={(e) => setDraftLine({ ...draftLine, FromBinLoc: e.target.value })}
            onKeyDown={stopEnterSubmit}
            onBlur={() => saveRow()}
            disabled={isRowLocked}
          />
          <FieldLookupButton
            hasValue={Boolean(draftLine.FromBinLoc)}
            onSearch={() => setIsBinModalOpen(true)}
            onClear={() => patchLine({ FromBinLoc: "" })}
            disabled={isRowLocked}
          />
        </div>
      </td>
      )}

      {/* Branch (derived from Warehouse) */}
      {multiBranchEnabled && isFieldVisible("BPLid") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed text-center text-[10px]"
          value={resolveBranchName(draftLine.BPLid ?? resolveBranchForWarehouse(draftLine.WhsCode, warehouses), allBranches)}
          disabled
          readOnly
        />
      </td>
      )}

      {/* Quantity */}
      {isFieldVisible("Quantity") && (
      <td className="py-2 px-4">
        <Input
          name={`Qty-${index}`}
          className="h-6 w-full text-right"
          type="number"
          step="any"
          min={0}
          value={draftLine.Quantity ?? 0}
          onKeyDown={stopEnterSubmit}
          onChange={(e) => {
            let numericVal = Number(e.target.value);
            if (!isNaN(numericVal)) {
              qtyGuard.track(numericVal);
              const updatedLine = { ...draftLine, Quantity: numericVal };
              setDraftLine(updatedLine);
              updateLineByIndex(index, updatedLine);
            }
          }}
          onBlur={(e) => {
            const { ok, value } = qtyGuard.resolve(e.target.value);
            const finalLine = ok ? draftLine : { ...draftLine, Quantity: value };
            if (!ok) setDraftLine(finalLine);
            saveRow(finalLine);
          }}
          disabled={isRowLocked}
        />
      </td>
      )}

      {/* Order Qty (Transfer Request only): read-only reference mirroring Quantity
          as originally requested. */}
      {invConfig.type === DocumentType.InvTransferReq && isFieldVisible("OrderQuantity") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.Quantity ?? 0}
          disabled
          readOnly
        />
      </td>
      )}

      {/* Qty In Whs */}
      {isFieldVisible("OnHand") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.OnHand ?? 0}
          disabled
          readOnly
        />
      </td>
      )}

      {/* Committed Qty / Ordered Qty (Transfer Request only - see
          documentFieldsConfig.ts): same per-warehouse source as Qty In Whs above. */}
      {isFieldVisible("CommittedQty") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.CommittedQty ?? 0}
          disabled
          readOnly
        />
      </td>
      )}

      {isFieldVisible("OrderedQty") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.OrderedQty ?? 0}
          disabled
          readOnly
        />
      </td>
      )}

      {/* Base Order Qty (Good Issue / Good Receipt / Transfer only): read-only
          reference to the base document's quantity when this line was drawn from
          one. Blank if manually created. */}
      {invConfig.type !== DocumentType.InvTransferReq && isFieldVisible("BaseQuantity") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.BaseQuantity ?? ""}
          disabled
          readOnly
        />
      </td>
      )}

      {/* Open Qty (Transfer Request only) */}
      {invConfig.type === DocumentType.InvTransferReq && isFieldVisible("OpenQty") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full text-right bg-slate-50 cursor-not-allowed"
          type="number"
          step="any"
          value={draftLine.RemainingOpenQuantity ?? 0}
          disabled
          readOnly
        />
      </td>
      )}

      {/* UoM Code*/}
      {isFieldVisible("UoMCode") && (
      <td className="py-2 px-4">
        <CopyDownField
          disabled={isRowLocked}
          onCopyDown={() => copyFieldToLinesBelow(index, "UoMCode", draftLine.UoMCode)}
        >
          <div className="flex items-center gap-1">
            <Input
              className="h-6 w-full bg-slate-50 cursor-not-allowed"
              value={normalizeInventoryUom(draftLine.UoMCode)}
              disabled
              readOnly
            />
            {/* {!isManualUom(draftLine.UoMCode) && ( */}
            {!isManualUom(draftLine.UoMCode, draftLine.UgpEntry) && (
              <FieldLookupButton
                hasValue={Boolean(draftLine.UoMCode)}
                onSearch={() => setUomDialogOpen(true)}
                onClear={() => patchLine({ UoMCode: "", MeasureUnit: "" })}
                disabled={isRowLocked}
              />
            )}
          </div>
        </CopyDownField>
      </td>
      )}

        {/* UoM Name*/}
      {isFieldVisible("UoMName") && (
      <td className="py-2 px-4">
        <Input
          className="h-6 w-full bg-slate-50 cursor-not-allowed"
          value={draftLine.MeasureUnit || getUoMName(normalizeInventoryUom(draftLine.UoMCode)) || ""}
          disabled
          readOnly
        />
      </td>
      )}

      {/* UoM Group: editable, shown by name like SAP's own UI. Picking a new
          group clears UoMCode/MeasureUnit since the current UoM may not belong
          to the newly selected group. Available across the whole Inventory module. */}
      {isFieldVisible("UoMGroupName") && (
      <td className="py-2 px-4">
        <CopyDownField
          disabled={isRowLocked}
          onCopyDown={() => copyFieldToLinesBelow(index, "UgpEntry", draftLine.UgpEntry)}
        >
          <div className="flex items-center gap-1">
            <Input
              className="h-6 w-full bg-slate-50 cursor-not-allowed"
              value={getUoMGroupName(draftLine.UgpEntry)}
              disabled
              readOnly
            />
            <FieldLookupButton
              hasValue={Boolean(draftLine.UgpEntry)}
              onSearch={() => setUomGroupDialogOpen(true)}
              onClear={() => patchLine({ UgpEntry: undefined, UoMCode: "", MeasureUnit: "" })}
              disabled={isRowLocked}
            />
          </div>
        </CopyDownField>
      </td>
      )}

      {isProjectVisible && (
        <td className="py-2 px-4">
          <CopyDownField
            disabled={isRowLocked || !isProjectEnabled}
            onCopyDown={() => copyFieldToLinesBelow(index, "Project", draftLine.Project)}
          >
            <div className="flex items-center gap-1 w-full">
              <Input
                className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed"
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
                disabled={isRowLocked || !isProjectEnabled}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {(isGoodIssue || isGoodReceipt) && isFieldVisible("AccountCode") && (
        <td className="py-2 px-4">
          <CopyDownField
            disabled={isRowLocked}
            onCopyDown={() => copyFieldToLinesBelow(index, "AccountCode", draftLine.AccountCode)}
          >
            <div className="flex items-center gap-1 w-full">
              <Input
                className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed"
                value={draftLine.AccountCode || ""}
                disabled
                readOnly
              />
              <FieldLookupButton
                hasValue={Boolean(draftLine.AccountCode)}
                onSearch={() => {
                  if (chartOfAccounts.length === 0 && !chartOfAccountsLoading) {
                    loadChartOfAccounts();
                  }
                  setAccountModalOpen(true);
                }}
                onClear={() => patchLine({ AccountCode: "", AccountName: "" })}
                disabled={isRowLocked}
              />
            </div>
          </CopyDownField>
        </td>
      )}

      {(isGoodIssue || isGoodReceipt) && isFieldVisible("AccountName") && (
        <td className="py-2 px-4">
          <Input
            className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed"
            value={draftLine.AccountName || ""}
            disabled
            readOnly
          />
        </td>
      )}

      {isGoodIssue && activeDimensions.flatMap((n) => {
        const costingField = costingCodeField(n);
        const cogsField = cogsCostingCodeField(n);
        return [
          <td className="py-2 px-2 w-[160px]" key={costingField}>
            <CopyDownField
              disabled={isRowLocked}
              onCopyDown={() => copyFieldToLinesBelow(index, costingField as any, (draftLine as any)[costingField])}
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
                  disabled={isRowLocked}
                />
              </div>
            </CopyDownField>
          </td>,
          <td className="py-2 px-2 w-[160px]" key={cogsField}>
            <CopyDownField
              disabled={isRowLocked}
              onCopyDown={() => copyFieldToLinesBelow(index, cogsField as any, (draftLine as any)[cogsField])}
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
                  disabled={isRowLocked}
                />
              </div>
            </CopyDownField>
          </td>,
        ];
      })}

      <LineUDFCells
        docType={invConfig.type}
        line={draftLine}
        disabled={isRowLocked}
        fmsContext={Object.fromEntries(
          Object.entries(draftLine)
            .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
            .map(([k, v]) => [k, String(v)])
        )}
        onPatch={patchLine}
        allowedFields={fieldAccess}
      />

      <WarehouseSelectorDialog
        open={isWhsModalOpen}
        onClose={() => setIsWhsModalOpen(false)}
        onSelect={handleWhsSelect}
        itemCode={line.ItemCode}
        itemQtyInWhs={line.QtyInWhs}
      />

      <BinLocationSelectorDialog
        open={isBinModalOpen}
        onClose={() => setIsBinModalOpen(false)}
        onSelect={(code) => patchLine({ FromBinLoc: code })}
      />

      <UoMSelectorDialog
        open={uomDialogOpen}
        onClose={() => setUomDialogOpen(false)}
        onSelect={(uom) => {
          patchLine({ UoMCode: uom.Code, MeasureUnit: uom.Name });
        }}
        ugpEntry={draftLine.UgpEntry}
      />

      <UoMGroupSelectorDialog
        open={uomGroupDialogOpen}
        onClose={() => setUomGroupDialogOpen(false)}
        onSelect={(group) => {
          patchLine({ UgpEntry: group.AbsEntry, UoMCode: "", MeasureUnit: "" });
        }}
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

      <GenericModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        data={chartOfAccounts}
        onSelect={(value) => {
          const selectedAccount = chartOfAccounts.find((a: any) => a.Code === value);
          if (!selectedAccount) return;
          patchLine({ AccountCode: selectedAccount.Code, AccountName: selectedAccount.Name });
          setAccountModalOpen(false);
        }}
        columns={glAccountColumns}
        title="Select G/L Account"
        onLoadMore={loadMoreChartOfAccounts}
        hasMore={chartOfAccountsHasMore}
        isLoading={chartOfAccountsLoading}
        onRetry={loadChartOfAccounts}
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
        getSelectValue={(item: any) => item.Code}
      />
    </>
  );
}
