"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { FinancialDocumentLayout } from "@/components/Financials/FinancialDocumentLayout";
import { FinancialFooter } from "@/components/Financials/FinancialFooter";
import { JournalVoucherHeader } from "@/components/Financials/JournalVoucherHeader";
import { JournalVoucherList } from "@/components/Financials/JournalVoucherList";
import { JournalEntryItems } from "@/components/Financials/JournalEntryItems";
import { useJournalVoucherDocument } from "@/stores/financial/useJournalVoucherDocument";
import { useBranchStore } from "@/stores/useBranchStore";
import { DocumentType } from "@/types/master/DocumentType";
import { postJournalVoucher } from "@/api+/sap/financial/financialService";

const extractApiErrorMessage = (error: any, fallback: string): string =>
  error?.response?.data?.error?.message?.value ||
  (typeof error?.response?.data?.error === "string" ? error.response.data.error : undefined) ||
  error?.response?.data?.message ||
  fallback;

const toIsoDateTime = (value: string) => (value ? `${value}T00:00:00Z` : null);

export default function JournalVoucherEntryPage() {
  const store = useJournalVoucherDocument();
  const sessionDefaultBranch = useBranchStore((s) => s.sessionDefaultBranch);

  const [mode, setMode] = useState<"list" | "entry">("list");
  const [isSaving, setIsSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const isFieldVisible = (field: string) => store.fieldAccess.includes(field);

  useEffect(() => {
    if (mode !== "entry" || sessionDefaultBranch == null) return;
    store.lines.forEach((line, index) => {
      if (!line.BPLid) store.updateLineByIndex(index, { BPLid: String(sessionDefaultBranch) });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionDefaultBranch, mode]);

  const handleNew = () => {
    store.reset();
    setMode("list");
  };

  const handleAddToNewVoucher = () => {
    store.reset();
    setMode("entry");
  };

  const validateLines = (): string | null => {
    const validLines = store.lines.filter((l) => l.AccountCode.trim() !== "");
    if (validLines.length < 2) {
      return "A Journal Voucher needs at least two lines, each with a G/L Account.";
    }
    if (validLines.some((l) => Number(l.Debit) > 0 && Number(l.Credit) > 0)) {
      return "A single line cannot have both Debit and Credit values.";
    }
    if (validLines.some((l) => Number(l.Debit) <= 0 && Number(l.Credit) <= 0)) {
      return "Each line must have either a Debit or a Credit amount.";
    }
    return null;
  };

  const handlePost = async () => {
    if (!store.Memo.trim()) {
      toast.error("Remarks/Memo is required.");
      return;
    }
    if (!store.DueDate) {
      toast.error("Due Date is required.");
      return;
    }
    if (store.PostingDate && store.DueDate < store.PostingDate) {
      toast.error("Due Date cannot be earlier than Posting Date.");
      return;
    }
    const lineError = validateLines();
    if (lineError) {
      toast.error(lineError);
      return;
    }

    setIsSaving(true);
    try {
      const validLines = store.lines.filter((l) => l.AccountCode.trim() !== "");
      const payload = {
        JournalVoucher: {
          JournalEntry: {
            ReferenceDate: toIsoDateTime(store.PostingDate),
            DueDate: toIsoDateTime(store.DueDate),
            TaxDate: toIsoDateTime(store.TaxDate),
            Memo: store.Memo,
            Reference: store.Reference,
            Reference2: store.Reference2 || undefined,
            Reference3: store.Reference3 || undefined,
            JournalEntryLines: validLines.map((line) => ({
              AccountCode: line.AccountCode,
              Debit: Number(line.Debit) || 0,
              Credit: Number(line.Credit) || 0,
              LineMemo: line.LineMemo || "",
              TaxGroup: line.TaxGroup || undefined,
              BPLID: line.BPLid ? line.BPLid : (sessionDefaultBranch != null ? String(sessionDefaultBranch) : undefined),
            })),
          },
        },
      };

      await postJournalVoucher(payload);
      toast.success("Journal Voucher created successfully!");
      store.reset();
      setReloadToken((token) => token + 1);
      setMode("list");
    } catch (error: any) {
      toast.error(extractApiErrorMessage(error, "Failed to create Journal Voucher."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FinancialDocumentLayout
      title="Journal Vouchers"
      docType={DocumentType.JournalVoucher}
      docEntry={store.PostedDocEntry}
      onNewDocument={handleNew}
      setFieldAccess={store.setFieldAccess}
      actions={
        mode === "entry" ? (
          <Button type="button" variant="outline" size="sm" onClick={handleNew}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Vouchers
          </Button>
        ) : undefined
      }
    >
      {mode === "list" ? (
        <JournalVoucherList onAddToNewVoucher={handleAddToNewVoucher} reloadToken={reloadToken} />
      ) : (
        <>
          <div className="p-6 flex flex-col gap-4">
            <JournalVoucherHeader isFieldVisible={isFieldVisible} />
            <JournalEntryItems
              lines={store.lines}
              isFieldVisible={isFieldVisible}
              disabled={false}
              onAddLine={() => store.addLine(sessionDefaultBranch)}
              onRemoveLine={store.removeLine}
              onPatchLine={store.updateLineByIndex}
              onCopyDown={store.copyFieldToLinesBelow}
              attachments={store.attachments}
              onAddAttachment={store.addAttachment}
              onRemoveAttachment={store.removeAttachment}
              onUpdateAttachment={store.updateAttachment}
            />
          </div>
          <FinancialFooter
            onPrimaryAction={handlePost}
            primaryLabel={isSaving ? "Saving..." : "Create Voucher"}
            disabled={isSaving}
          />
        </>
      )}
    </FinancialDocumentLayout>
  );
}
