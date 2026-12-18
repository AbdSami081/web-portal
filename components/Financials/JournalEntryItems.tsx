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

const ALL_COLUMNS = [
  { key: "AccountCode", title: "G/L Acct/BP Code", width: 150 },
  { key: "AccountName", title: "G/L Acct/BP Name", width: 180 },
  { key: "ControlAccount", title: "Control Acct", width: 130 },
  { key: "Debit", title: "Debit", width: 120 },
  { key: "Credit", title: "Credit", width: 120 },
  { key: "LineMemo", title: "Remarks Template", width: 170 },
  { key: "TaxGroup", title: "Tax Group", width: 120 },
  { key: "BPLid", title: "Branch", width: 90 },
];

type JournalEntryItemsProps = {
  lines: JournalEntryLine[];
  isFieldVisible: (field: string) => boolean;
  disabled: boolean;
  onAddLine: () => void;
  onRemoveLine: (index: number) => void;
  onPatchLine: (index: number, patch: Partial<JournalEntryLine>) => void;
  onCopyDown: (index: number, field: keyof JournalEntryLine, value: unknown) => void;
  attachments: JournalEntryAttachment[];
  onAddAttachment: (file: File) => void;
  onRemoveAttachment: (lineNum: number) => void;
  onUpdateAttachment: (lineNum: number, updated: Partial<JournalEntryAttachment>) => void;
};

export function JournalEntryItems({
  lines,
  isFieldVisible,
  disabled,
  onAddLine,
  onRemoveLine,
  onPatchLine,
  onCopyDown,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onUpdateAttachment,
}: JournalEntryItemsProps) {
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const [vatGroups, setVatGroups] = useState<FreightWithCharges[]>([]);
  const chartOfAccounts = useChartOfAccountsStore((s) => s.chartOfAccounts);
  const chartOfAccountsHasMore = useChartOfAccountsStore((s) => s.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((s) => s.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((s) => s.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((s) => s.loadMoreChartOfAccounts);

  useEffect(() => {
    fetchFreightWithCharges().then(setVatGroups);
  }, []);

  const columns = [
    { key: "serial", title: "#", width: 40 },
    { key: "actions", title: "", width: 48 },
    ...ALL_COLUMNS.filter((c) => isFieldVisible(c.key)),
  ];

  const debitTotal = lines.reduce((sum, l) => sum + (Number(l.Debit) || 0), 0);
  const creditTotal = lines.reduce((sum, l) => sum + (Number(l.Credit) || 0), 0);

  return (
    <Tabs defaultValue="content" className="w-full">
      <TabsList className="grid w-[240px] grid-cols-2 mb-4 bg-neutral-900 p-1 rounded-lg h-9 border border-neutral-800">
        <TabsTrigger
          value="content"
          className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 data-[state=active]:shadow-sm"
        >
          Content
        </TabsTrigger>
        <TabsTrigger
          value="attachments"
          className="rounded-md font-bold text-[9px] uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 data-[state=active]:shadow-sm"
        >
          Attachments
        </TabsTrigger>
      </TabsList>

      <TabsContent value="content" className="mt-0 animate-in fade-in zoom-in-95 duration-500 pt-6 overflow-x-auto">
        <div className="relative overflow-visible">
          <div className="absolute -top-6 left-2 z-50">
            {!disabled && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      onClick={onAddLine}
                      className="h-9 w-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-all hover:scale-110 active:scale-95 flex items-center justify-center border-2 border-white"
                    >
                      <Plus className="h-5 w-5 stroke-[2.5px]" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="bg-emerald-600 text-white border-emerald-500 font-semibold">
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
          onPatchLine(activeRowIndex, {
            AccountCode: selected.Code,
            AccountName: selected.Name,
            ControlAccount: selected.Code,
          });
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
    </Tabs>
  );
}
