import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash } from "lucide-react";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { CopyDownField } from "@/components/shared/CopyDownField";
import { LineUDFCells } from "@/components/shared/LineUDFCells";
import { GenericModal } from "@/modals/GenericModal";
import { useBranchStore } from "@/stores/useBranchStore";
import { resolveBranchName } from "@/lib/sap/helpers/branchHelper";
import { costingCodeField } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached, type DistributionRule } from "@/api+/sap/master-data/distribution/distributionService";
import type { JournalEntryLine } from "@/stores/financial/useJournalEntryDocument";
import type { FreightWithCharges } from "@/api+/sap/master-data/freight";

type JournalEntryItemRowProps = {
  index: number;
  line: JournalEntryLine;
  isFieldVisible: (field: string) => boolean;
  disabled: boolean;
  vatGroups: FreightWithCharges[];
  docType: number;
  activeDimensions: number[];
  fieldAccess?: string[] | null;
  onOpenAccountPicker: (index: number) => void;
  onOpenRemarksTemplatePicker: (index: number) => void;
  onPatchLine: (index: number, patch: Partial<JournalEntryLine>) => void;
  onRemoveLine: (index: number) => void;
  onCopyDown: (index: number, field: keyof JournalEntryLine, value: unknown) => void;
};

export function JournalEntryItemRow({
  index,
  line,
  isFieldVisible,
  disabled,
  vatGroups,
  docType,
  activeDimensions,
  fieldAccess,
  onOpenAccountPicker,
  onOpenRemarksTemplatePicker,
  onPatchLine,
  onRemoveLine,
  onCopyDown,
}: JournalEntryItemRowProps) {
  const allBranches = useBranchStore((s) => s.allBranches);
  const patchLine = (patch: Partial<JournalEntryLine>) => onPatchLine(index, patch);
  const hasDebit = Number(line.Debit) > 0;
  const hasCredit = Number(line.Credit) > 0;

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

  return (
    <>
      <td className="py-2 px-2 border-r border-neutral-100/10 text-center w-[40px]">
        {index + 1}
      </td>
      <td className="py-2 px-2 border-r border-neutral-100/10 text-center w-[48px]">
        <Button
          type="button"
          variant="ghost"
          className="h-6 w-6 p-0 hover:bg-red-100/10"
          onClick={() => onRemoveLine(index)}
          disabled={disabled}
        >
          <Trash className={`h-4 w-4 ${disabled ? "text-gray-500" : "text-red-500"}`} />
        </Button>
      </td>
      {isFieldVisible("AccountCode") && (
        <td className="py-2 px-4">
          <CopyDownField disabled={disabled} onCopyDown={() => onCopyDown(index, "AccountCode", line.AccountCode)}>
            <div className="flex items-center gap-1 w-full">
              <Input className="h-6 w-full bg-slate-50 cursor-not-allowed" value={line.AccountCode} disabled readOnly />
              <FieldLookupButton
                hasValue={Boolean(line.AccountCode)}
                onSearch={() => onOpenAccountPicker(index)}
                onClear={() => patchLine({ AccountCode: "", AccountName: "", ControlAccount: "" })}
                disabled={disabled}
              />
            </div>
          </CopyDownField>
        </td>
      )}
      {isFieldVisible("AccountName") && (
        <td className="py-2 px-4">
          <Input className="h-6 w-full bg-slate-50 cursor-not-allowed" value={line.AccountName} disabled readOnly />
        </td>
      )}
      {isFieldVisible("ControlAccount") && (
        <td className="py-2 px-4">
          <Input className="h-6 w-full bg-slate-50 cursor-not-allowed" value={line.ControlAccount} disabled readOnly />
        </td>
      )}
      {isFieldVisible("Debit") && (
        <td className="py-2 px-4">
          <Input
            name="Debit"
            type="number"
            step="any"
            className="h-6 w-full text-right disabled:bg-slate-50"
            value={line.Debit}
            disabled={disabled || hasCredit}
            onChange={(e) => patchLine({ Debit: e.target.value, Credit: e.target.value ? "" : line.Credit })}
          />
        </td>
      )}
      {isFieldVisible("Credit") && (
        <td className="py-2 px-4">
          <Input
            name="Credit"
            type="number"
            step="any"
            className="h-6 w-full text-right disabled:bg-slate-50"
            value={line.Credit}
            disabled={disabled || hasDebit}
            onChange={(e) => patchLine({ Credit: e.target.value, Debit: e.target.value ? "" : line.Debit })}
          />
        </td>
      )}
      {isFieldVisible("LineMemo") && (
        <td className="py-2 px-4">
          <CopyDownField disabled={disabled} onCopyDown={() => onCopyDown(index, "LineMemo", line.LineMemo)}>
            <Input
              name="LineMemo"
              className="h-6 w-full"
              value={line.LineMemo}
              disabled={disabled}
              onChange={(e) => patchLine({ LineMemo: e.target.value })}
            />
          </CopyDownField>
        </td>
      )}
      {isFieldVisible("RemarksTemplate") && (
        <td className="py-2 px-4">
          <CopyDownField
            disabled={disabled}
            onCopyDown={() => onCopyDown(index, "RemarksTemplate", line.RemarksTemplate)}
          >
            <div className="flex items-center gap-1 w-full">
              <Input
                className="h-6 w-full bg-slate-50 cursor-not-allowed"
                value={line.RemarksTemplate || ""}
                disabled
                readOnly
              />
              <FieldLookupButton
                hasValue={Boolean(line.RemarksTemplate)}
                onSearch={() => onOpenRemarksTemplatePicker(index)}
                onClear={() => patchLine({ RemarksTemplate: "" })}
                disabled={disabled}
              />
            </div>
          </CopyDownField>
        </td>
      )}
      {isFieldVisible("Reference1") && (
        <td className="py-2 px-4">
          <CopyDownField disabled={disabled} onCopyDown={() => onCopyDown(index, "Reference1", line.Reference1)}>
            <Input
              name="Reference1"
              className="h-6 w-full"
              value={line.Reference1}
              disabled={disabled}
              onChange={(e) => patchLine({ Reference1: e.target.value })}
            />
          </CopyDownField>
        </td>
      )}
      {isFieldVisible("Reference2") && (
        <td className="py-2 px-4">
          <CopyDownField disabled={disabled} onCopyDown={() => onCopyDown(index, "Reference2", line.Reference2)}>
            <Input
              name="Reference2"
              className="h-6 w-full"
              value={line.Reference2}
              disabled={disabled}
              onChange={(e) => patchLine({ Reference2: e.target.value })}
            />
          </CopyDownField>
        </td>
      )}
      {isFieldVisible("TaxGroup") && (
        <td className="py-2 px-4">
          <Select
            value={line.TaxGroup || undefined}
            disabled={disabled}
            onValueChange={(value) => patchLine({ TaxGroup: value })}
          >
            <SelectTrigger name="TaxGroup" className="h-6 w-full text-xs">
              <SelectValue placeholder="-" />
            </SelectTrigger>
            <SelectContent>
              {vatGroups.filter((g) => g.Code).map((g) => (
                <SelectItem key={g.Code} value={g.Code as string}>{g.Name || g.Code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
      )}
      {isFieldVisible("BPLid") && (
        <td className="py-2 px-2">
          <Input
            className="h-6 w-full bg-gray-100 text-gray-500 cursor-not-allowed text-center text-[10px]"
            value={resolveBranchName(line.BPLid ? Number(line.BPLid) : undefined, allBranches)}
            disabled
            readOnly
          />
        </td>
      )}

      {activeDimensions.map((n) => {
        const field = costingCodeField(n);
        if (!isFieldVisible(field)) return null;

        return (
          <td className="py-2 px-2" key={field}>
            <CopyDownField
              disabled={disabled}
              onCopyDown={() => onCopyDown(index, field as keyof JournalEntryLine, (line as any)[field])}
            >
              <div className="flex items-center gap-1 w-full">
                <Input
                  className="h-6 w-full bg-slate-50 text-left text-xs cursor-not-allowed"
                  value={(line as any)[field] || ""}
                  disabled
                  readOnly
                />
                <FieldLookupButton
                  hasValue={Boolean((line as any)[field])}
                  onSearch={() => openDistModal(field, n)}
                  onClear={() => patchLine({ [field]: "" } as Partial<JournalEntryLine>)}
                  disabled={disabled}
                />
              </div>
            </CopyDownField>
          </td>
        );
      })}

      <LineUDFCells
        docType={docType}
        line={line as Record<string, any>}
        onPatch={(patch) => patchLine(patch as Partial<JournalEntryLine>)}
        disabled={disabled}
        allowedFields={fieldAccess}
      />

      <GenericModal
        open={distModalOpen}
        onClose={() => setDistModalOpen(false)}
        onSelect={(value) => {
          patchLine({ [activeDistField]: value } as Partial<JournalEntryLine>);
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
