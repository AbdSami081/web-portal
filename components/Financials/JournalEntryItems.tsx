import { ui } from "@/lib/ui/classes";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import { GenericModal } from "@/modals/GenericModal";
import { AttachmentsTab } from "@/components/shared/AttachmentsTab";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { fetchFreightWithCharges } from "@/api+/sap/master-data/freight";
import type { FreightWithCharges } from "@/api+/sap/master-data/freight";
import type { JournalEntryLine, JournalEntryAttachment } from "@/stores/financial/useJournalEntryDocument";
import { JournalEntryItemRow } from "@/components/Financials/JournalEntryItemRow";
import { toast } from "sonner";
import { getChartOfAccounts } from "@/api+/sap/financial/financialService";
import { MAX_EXCEL_PASTE_ROWS } from "@/lib/constants/excelPaste";
import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";
import { getRemarksTemplates, RemarksTemplate } from "@/api+/sap/master-data";
import { costingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached } from "@/api+/sap/master-data/distribution/distributionService";
import { useLineUDFs, lineUdfColumns } from "@/components/shared/LineUDFCells";
import { parseJournalExcelPaste } from "@/lib/sap/helpers/journalExcelPaste";

const ALL_COLUMNS = [
  { key: "AccountCode", title: "G/L Acct/BP Code", width: 150 },
  { key: "AccountName", title: "G/L Acct/BP Name", width: 180 },
  { key: "ControlAccount", title: "Control Acct", width: 130 },
  { key: "Debit", title: "Debit", width: 120 },
  { key: "Credit", title: "Credit", width: 120 },
  { key: "LineMemo", title: "Remarks", width: 170 },
  { key: "RemarksTemplate", title: "Remarks Template", width: 190 },
  { key: "Reference1", title: "Ref. 1", width: 130 },
  { key: "Reference2", title: "Ref. 2", width: 130 },
  { key: "TaxGroup", title: "Tax Group", width: 120 },
  { key: "BPLid", title: "Branch", width: 90 },
];

type JournalEntryItemsProps = {
  lines: JournalEntryLine[];
  isFieldVisible: (field: string) => boolean;
  docType: number;
  fieldAccess?: string[] | null;
  disabled: boolean;
  onAddLine: () => void;
  onRemoveLine: (index: number) => void;
  onPatchLine: (index: number, patch: Partial<JournalEntryLine>) => void;
  onAddLines?: (lines: Partial<JournalEntryLine>[]) => void;
  onCopyDown: (index: number, field: keyof JournalEntryLine, value: unknown) => void;
  attachments: JournalEntryAttachment[];
  onAddAttachment: (file: File) => void;
  onRemoveAttachment: (lineNum: number) => void;
  onUpdateAttachment: (lineNum: number, updated: Partial<JournalEntryAttachment>) => void;
};

export function JournalEntryItems({
  lines,
  isFieldVisible,
  docType,
  fieldAccess,
  disabled,
  onAddLine,
  onRemoveLine,
  onPatchLine,
  onAddLines,
  onCopyDown,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onUpdateAttachment,
}: JournalEntryItemsProps) {
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const [remarksTemplates, setRemarksTemplates] = useState<RemarksTemplate[]>([]);
  const [remarksTemplateModalOpen, setRemarksTemplateModalOpen] = useState(false);
  const [remarksTemplatesLoading, setRemarksTemplatesLoading] = useState(false);
  const [vatGroups, setVatGroups] = useState<FreightWithCharges[]>([]);
  const chartOfAccounts = useChartOfAccountsStore((s) => s.chartOfAccounts);
  const chartOfAccountsHasMore = useChartOfAccountsStore((s) => s.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((s) => s.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((s) => s.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((s) => s.loadMoreChartOfAccounts);

  useEffect(() => {
    fetchFreightWithCharges().then(setVatGroups);
  }, []);

  const openRemarksTemplatePicker = (index: number) => {
    setActiveRowIndex(index);
    setRemarksTemplateModalOpen(true);
    if (remarksTemplates.length > 0 || remarksTemplatesLoading) return;
    setRemarksTemplatesLoading(true);
    getRemarksTemplates()
      .then(setRemarksTemplates)
      .catch(() => setRemarksTemplates([]))
      .finally(() => setRemarksTemplatesLoading(false));
  };

  const activeDimensions = useActiveDimensions();
  const dimensionLabels = useDimensionLabels();
  const lineUdfs = useLineUDFs(docType);

  const columns = [
    { key: "serial", title: "#", width: 40 },
    { key: "actions", title: "", width: 48 },
    ...ALL_COLUMNS.filter((c) => isFieldVisible(c.key)),
    ...activeDimensions
      .filter((n) => isFieldVisible(costingCodeField(n)))
      .map((n) => ({
        key: costingCodeField(n),
        title: distributionFieldTitle(n, false, dimensionLabels[n]),
        width: 180,
      })),
    ...lineUdfColumns(lineUdfs, fieldAccess),
  ];

  const debitTotal = lines.reduce((sum, l) => sum + (Number(l.Debit) || 0), 0);
  const creditTotal = lines.reduce((sum, l) => sum + (Number(l.Credit) || 0), 0);

  const handleExcelPaste = async (e: React.ClipboardEvent) => {
    if (disabled || !onAddLines) return;

    const text = e.clipboardData.getData("text");
    if (!text || (!text.includes("\t") && !text.includes("\n"))) return;

    e.preventDefault();

    let { rows: parsedRows, unknownHeaders } = parseJournalExcelPaste(
      text,
      dimensionLabels,
      activeDimensions
    );

    if (unknownHeaders.length > 0) {
      toast.warning(
        `These columns were not recognised and were skipped: ${unknownHeaders.join(", ")}`
      );
    }

    if (parsedRows.length > MAX_EXCEL_PASTE_ROWS) {
      toast.error(
        `Pasted ${parsedRows.length} rows — only the first ${MAX_EXCEL_PASTE_ROWS} were processed. Paste the rest separately.`
      );
      parsedRows = parsedRows.slice(0, MAX_EXCEL_PASTE_ROWS);
    }

    if (parsedRows.length === 0) return;

    const toastId = toast.loading(`Looking up ${parsedRows.length} account(s)...`);

    const uniqueCodes = Array.from(new Set(parsedRows.map((r) => r.accountCode)));
    const namesByCode = new Map<string, string>();

    for (const code of uniqueCodes) {
      const known = chartOfAccounts.find((a: any) => a.Code === code);
      if (known) {
        namesByCode.set(code, known.Name);
        continue;
      }
      try {
        const data = await getChartOfAccounts(0, code);
        const raw = typeof data === "string" ? JSON.parse(data) : data;
        const list: any[] = Array.isArray(raw) ? raw : raw?.value || [];
        const match = list.find((a) => a.Code === code);
        if (match) namesByCode.set(code, match.Name);
      } catch {
        namesByCode.delete(code);
      }
    }

    const usedDimensions = activeDimensions.filter((n) =>
      parsedRows.some((r) => r.costingCodes[costingCodeField(n)])
    );
    const validRuleCodes = new Map<number, Map<string, string>>();
    for (const dimension of usedDimensions) {
      try {
        const rules = await getDistributionRulesCached(dimension);
        validRuleCodes.set(
          dimension,
          new Map(rules.map((rule) => [rule.Code.trim().toLowerCase(), rule.Code]))
        );
      } catch {
        validRuleCodes.delete(dimension);
      }
    }

    const pastedTemplates = parsedRows.some((r) => r.remarksTemplate);
    const knownTemplates = new Map<string, string>();
    if (pastedTemplates) {
      try {
        const templates = remarksTemplates.length > 0 ? remarksTemplates : await getRemarksTemplates();
        if (remarksTemplates.length === 0) setRemarksTemplates(templates);
        for (const template of templates) {
          knownTemplates.set(template.Name.trim().toLowerCase(), template.Name);
          if (template.Code) knownTemplates.set(template.Code.trim().toLowerCase(), template.Name);
        }
      } catch {
        knownTemplates.clear();
      }
    }

    const newLines: Partial<JournalEntryLine>[] = [];
    const notFound: string[] = [];
    const invalidRules: string[] = [];
    const invalidTemplates: string[] = [];

    for (const row of parsedRows) {
      const name = namesByCode.get(row.accountCode);
      if (name === undefined) {
        notFound.push(row.accountCode);
        continue;
      }
      const costingCodes: Record<string, string> = {};
      for (const dimension of activeDimensions) {
        const field = costingCodeField(dimension);
        const pasted = row.costingCodes[field];
        if (!pasted) continue;

        const known = validRuleCodes.get(dimension);
        if (!known) {
          costingCodes[field] = pasted;
          continue;
        }

        const match = known.get(pasted.trim().toLowerCase());
        if (match) {
          costingCodes[field] = match;
        } else {
          invalidRules.push(`${pasted} (${distributionFieldTitle(dimension, false, dimensionLabels[dimension])})`);
        }
      }

      let remarksTemplate = "";
      if (row.remarksTemplate) {
        const match = knownTemplates.get(row.remarksTemplate.trim().toLowerCase());
        if (match) {
          remarksTemplate = match;
        } else {
          invalidTemplates.push(row.remarksTemplate);
        }
      }

      const debit = row.debit;
      const credit = row.credit;
      newLines.push({
        ...costingCodes,
        AccountCode: row.accountCode,
        AccountName: name,
        ControlAccount: row.accountCode,
        Debit: debit > 0 ? String(debit) : "",
        Credit: debit > 0 ? "" : credit > 0 ? String(credit) : "",
        LineMemo: row.lineMemo || remarksTemplate,
        RemarksTemplate: remarksTemplate,
        Reference1: row.reference1,
        Reference2: row.reference2,
      });
    }

    if (newLines.length > 0) onAddLines(newLines);

    toast.dismiss(toastId);
    if (newLines.length > 0) toast.success(`${newLines.length} line(s) added successfully.`);
    if (notFound.length > 0) {
      const preview = notFound.slice(0, 20).join(", ");
      toast.error(
        `${notFound.length} account(s) not found: ${preview}${notFound.length > 20 ? "…" : ""}`
      );
    }
    if (invalidRules.length > 0) {
      const unique = Array.from(new Set(invalidRules));
      toast.error(
        `Distribution rule not found, left blank: ${unique.slice(0, 20).join(", ")}${unique.length > 20 ? "…" : ""}`
      );
    }
    if (invalidTemplates.length > 0) {
      const unique = Array.from(new Set(invalidTemplates));
      toast.error(
        `Remarks template not found, left blank: ${unique.slice(0, 20).join(", ")}${unique.length > 20 ? "…" : ""}`
      );
    }
  };

  return (
    <Tabs defaultValue="content" className="w-full">
      <TabsList className={ui.tabList}>
        <TabsTrigger
          value="content"
          className={ui.tab}
        >
          Content
        </TabsTrigger>
        <TabsTrigger
          value="attachments"
          className={ui.tab}
        >
          Attachments
        </TabsTrigger>
      </TabsList>

      <TabsContent value="content" className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 overflow-x-auto">
        <div className="relative overflow-visible" onPaste={handleExcelPaste}>
          <div className="absolute -top-6 left-2 z-50">
            {!disabled && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      onClick={onAddLine}
                      className={ui.addButton}
                    >
                      <Plus className="h-5 w-5 stroke-[2.5px]" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="bg-gray-900 text-white border-gray-700 font-semibold">
                    Add Line
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>

          <ResizableTable
            columns={columns}
            data={lines}
            emptyMessage="No journal lines."
            renderRow={(line, index) => (
              <JournalEntryItemRow
                index={index}
                line={line}
                isFieldVisible={isFieldVisible}
                disabled={disabled}
                vatGroups={vatGroups}
                docType={docType}
                activeDimensions={activeDimensions}
                fieldAccess={fieldAccess}
                onOpenRemarksTemplatePicker={openRemarksTemplatePicker}
                onPatchLine={onPatchLine}
                onRemoveLine={onRemoveLine}
                onCopyDown={onCopyDown}
                onOpenAccountPicker={(idx) => {
                  setActiveRowIndex(idx);
                  if (chartOfAccounts.length === 0 && !chartOfAccountsLoading) {
                    loadChartOfAccounts();
                  }
                  setAccountModalOpen(true);
                }}
              />
            )}
          />

          <div className="flex items-center justify-end mt-2">
            <div className="text-sm flex gap-6">
              <span>Total Debit: <b>{debitTotal.toFixed(2)}</b></span>
              <span>Total Credit: <b>{creditTotal.toFixed(2)}</b></span>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="attachments" className="mt-0 pt-6">
        <AttachmentsTab
          attachments={attachments}
          addAttachment={onAddAttachment}
          removeAttachment={onRemoveAttachment}
          updateAttachment={onUpdateAttachment}
          isTableDisabled={disabled}
        />
      </TabsContent>

      <GenericModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        data={chartOfAccounts}
        onSelect={(value) => {
          if (activeRowIndex === null) return;
          const selected = chartOfAccounts.find((a: any) => a.Code === value);
          if (!selected) return;

          const current = lines[activeRowIndex];
          const patch: Partial<JournalEntryLine> = {
            AccountCode: selected.Code,
            AccountName: selected.Name,
            ControlAccount: selected.Code,
          };

          if (!Number(current?.Debit) && !Number(current?.Credit)) {
            const balance = lines.reduce(
              (sum, l, i) =>
                i === activeRowIndex ? sum : sum + (Number(l.Debit) || 0) - (Number(l.Credit) || 0),
              0
            );
            if (balance > 0) patch.Credit = String(balance);
            else if (balance < 0) patch.Debit = String(-balance);
          }

          onPatchLine(activeRowIndex, patch);
          setAccountModalOpen(false);
        }}
        columns={[
          { key: "Code", label: "G/L Account" },
          { key: "Name", label: "Name" },
        ]}
        title="Select G/L Account"
        onLoadMore={loadMoreChartOfAccounts}
        hasMore={chartOfAccountsHasMore}
        isLoading={chartOfAccountsLoading}
        onRetry={loadChartOfAccounts}
      />

      <GenericModal
        open={remarksTemplateModalOpen}
        onClose={() => setRemarksTemplateModalOpen(false)}
        data={remarksTemplates}
        isLoading={remarksTemplatesLoading}
        onSelect={(value) => {
          if (activeRowIndex === null) return;
          const selected = remarksTemplates.find((t) => t.Code === value);
          if (!selected) return;
          onPatchLine(activeRowIndex, { RemarksTemplate: selected.Name, LineMemo: selected.Name });
          setRemarksTemplateModalOpen(false);
        }}
        columns={[
          { key: "Code", label: "#" },
          { key: "Name", label: "Remarks" },
        ]}
        title="Remarks Templates"
        getSelectValue={(item: any) => item.Code}
      />
    </Tabs>
  );
}
