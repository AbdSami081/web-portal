"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Maximize2, Minimize2 } from "lucide-react";
import { toast } from "sonner";
import { GenericModal } from "@/modals/GenericModal";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { useWithholdingTaxStore, WTaxLiableLine } from "@/stores/shared/useWithholdingTaxStore";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { getWithholdingTaxCodes } from "@/api+/sap/master-data/withholdingTax/withholdingTaxService";
import {
  resolveEffectiveRate,
  formatWTaxCategory,
  formatWTaxBaseType,
  formatWTaxCriteria,
  formatWTaxRounding,
} from "@/lib/sap/helpers/withholdingTaxEngine";
import { WithholdingTaxCodeDefinition } from "@/types/withholdingTax.type";

const glAccountColumns = [
  { key: "Code", label: "G/L Account" },
  { key: "Name", label: "Name" },
];

interface WithholdingTaxTableModalProps {
  open: boolean;
  onClose: () => void;
  postingDate: string;
  lines: WTaxLiableLine[];
  currency?: string;
  readOnly?: boolean;
}

export function WithholdingTaxTableModal({
  open,
  onClose,
  postingDate,
  lines,
  currency,
  readOnly = false,
}: WithholdingTaxTableModalProps) {
  const rows = useWithholdingTaxStore((s) => s.rows);
  const bpAllowedWTCodes = useWithholdingTaxStore((s) => s.bpAllowedWTCodes);
  const addRow = useWithholdingTaxStore((s) => s.addRow);
  const updateTaxableAmount = useWithholdingTaxStore((s) => s.updateTaxableAmount);
  const updateWTAmount = useWithholdingTaxStore((s) => s.updateWTAmount);
  const updateAccount = useWithholdingTaxStore((s) => s.updateAccount);
  const removeRow = useWithholdingTaxStore((s) => s.removeRow);

  const [isMaximized, setIsMaximized] = useState(false);
  const [codeListOpen, setCodeListOpen] = useState(false);
  const [codeDefs, setCodeDefs] = useState<WithholdingTaxCodeDefinition[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeAccountRowIndex, setActiveAccountRowIndex] = useState<number | null>(null);
  const chartOfAccounts = useChartOfAccountsStore((s) => s.chartOfAccounts);
  const chartOfAccountsHasMore = useChartOfAccountsStore((s) => s.hasMore);
  const chartOfAccountsLoading = useChartOfAccountsStore((s) => s.isLoading);
  const loadChartOfAccounts = useChartOfAccountsStore((s) => s.loadChartOfAccounts);
  const loadMoreChartOfAccounts = useChartOfAccountsStore((s) => s.loadMoreChartOfAccounts);

  useEffect(() => {
    if (!open) setIsMaximized(false);
  }, [open]);

  useEffect(() => {
    if (!codeListOpen || codeDefs.length > 0 || bpAllowedWTCodes.length === 0) return;
    setCodesLoading(true);
    getWithholdingTaxCodes(bpAllowedWTCodes)
      .then(setCodeDefs)
      .finally(() => setCodesLoading(false));
  }, [codeListOpen, bpAllowedWTCodes, codeDefs.length]);

  useEffect(() => {
    if (!accountModalOpen) return;
    const state = useChartOfAccountsStore.getState();
    if (state.chartOfAccounts.length === 0 && !state.isLoading) {
      void loadChartOfAccounts();
    }
  }, [accountModalOpen, loadChartOfAccounts]);

  const codePickerRows = codeDefs
    .filter((def) => !rows.some((r) => r.WTCode === def.WTCode))
    .map((def) => ({ def, resolved: resolveEffectiveRate(def, postingDate) }))
    .filter(({ resolved }) => !!resolved)
    .map(({ def, resolved }) => ({
      Code: def.WTCode,
      Name: def.WTName,
      Rate: resolved!.rate,
      EffectDate: resolved!.effectDate.split("T")[0],
      Currency: def.Currency || "Local",
      _def: def,
    }));

  const handleTableKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Tab" || event.shiftKey || readOnly || codeListOpen || accountModalOpen) return;

    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;

    event.preventDefault();
    setCodeListOpen(true);
  };

  const handleChooseCode = (item: (typeof codePickerRows)[number]) => {
    const err = addRow(item._def, postingDate, lines, currency);
    if (err) {
      toast.error(err);
      return;
    }
    setCodeListOpen(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent
          onKeyDown={handleTableKeyDown}
          className={`w-full flex flex-col p-6 overflow-hidden transition-all duration-200 ${
            isMaximized ? "sm:max-w-[98vw] max-w-[98vw] h-[96vh]" : "sm:max-w-6xl max-w-6xl max-h-[88vh]"
          }`}
        >
          <button
            type="button"
            onClick={() => setIsMaximized((prev) => !prev)}
            title={isMaximized ? "Restore" : "Maximize"}
            className="absolute right-10 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none"
          >
            {isMaximized ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            <span className="sr-only">{isMaximized ? "Restore" : "Maximize"}</span>
          </button>

          <DialogHeader className="shrink-0">
            <DialogTitle>Withholding Tax Table</DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-auto border rounded-md mt-2">
            <table className="min-w-full text-xs border-collapse">
              <thead className="app-thead">
                <tr>
                  {[
                    "Code",
                    "Name",
                    "Rate",
                    "Base Amount",
                    "Taxable Amount",
                    "WTax Amount",
                    "Category",
                    "Base Type",
                    "Criteria",
                    "Rounding",
                    "Account",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-semibold text-zinc-700 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="h-24 text-center text-zinc-400">
                      No Withholding Tax codes applied.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.WTCode} className={row.invalidForPostingDate ? "bg-red-50" : ""}>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          {row.WTCode}
                          {row.invalidForPostingDate && (
                            <span className="text-red-600" title="No effective rate for the posting date">
                              !
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.WTName}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">{row.Rate.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">{row.BaseAmount.toFixed(2)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Input
                          type="number"
                          step="any"
                          className="h-7 text-right w-28"
                          defaultValue={row.TaxableAmount}
                          key={`${row.WTCode}-${row.TaxableAmount}`}
                          disabled={readOnly}
                          onBlur={(e) => updateTaxableAmount(index, Number(e.target.value) || 0)}
                        />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Input
                          type="number"
                          step="any"
                          className="h-7 text-right w-28"
                          defaultValue={row.WTAmount}
                          key={`${row.WTCode}-${row.WTAmount}`}
                          disabled={readOnly}
                          onBlur={(e) => updateWTAmount(index, Number(e.target.value) || 0)}
                        />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatWTaxCategory(row.Category)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatWTaxBaseType(row.BaseType)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatWTaxCriteria(row.Criteria)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatWTaxRounding(row.Rounding)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>{row.Account}</span>
                          {!readOnly && (
                            <FieldLookupButton
                              hasValue={false}
                              onSearch={() => {
                                setActiveAccountRowIndex(index);
                                setAccountModalOpen(true);
                              }}
                              onClear={() => {}}
                              className="h-5 w-5"
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {!readOnly && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-red-600"
                            onClick={() => removeRow(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center mt-3 shrink-0">
            {!readOnly && (
              <Button type="button" variant="outline" size="sm" onClick={() => setCodeListOpen(true)}>
                Add Withholding Tax Code
              </Button>
            )}
            <Button type="button" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <GenericModal
        open={codeListOpen}
        onClose={() => setCodeListOpen(false)}
        onSelect={() => {}}
        data={codePickerRows}
        columns={[
          { key: "Code", label: "Code" },
          { key: "Name", label: "Name" },
          { key: "Rate", label: "Rate" },
          { key: "EffectDate", label: "EffectDate" },
          { key: "Currency", label: "Currency" },
        ]}
        title="List of Withholding Tax"
        onRowClick={handleChooseCode}
        isLoading={codesLoading}
      />

      <GenericModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        data={chartOfAccounts}
        onSelect={(value) => {
          if (activeAccountRowIndex === null) return;
          const selectedAccount = chartOfAccounts.find((a: any) => a.Code === value);
          if (!selectedAccount) return;
          updateAccount(activeAccountRowIndex, selectedAccount.Code, selectedAccount.Name);
          setAccountModalOpen(false);
        }}
        columns={glAccountColumns}
        title="Select G/L Account"
        onLoadMore={loadMoreChartOfAccounts}
        hasMore={chartOfAccountsHasMore}
        isLoading={chartOfAccountsLoading}
        onRetry={loadChartOfAccounts}
      />
    </>
  );
}
