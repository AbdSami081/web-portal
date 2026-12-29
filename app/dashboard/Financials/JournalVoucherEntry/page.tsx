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
import { pickJournalLineExtras } from "@/lib/sap/helpers/journalPayloadHelper";
import { FINANCIAL_JOURNAL_DEFAULT_VISIBLE_FIELDS } from "@/lib/config/documentFieldsConfig";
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

  const isFieldVisible = (field: string) =>
    store.fieldAccess.includes(field) || FINANCIAL_JOURNAL_DEFAULT_VISIBLE_FIELDS.has(field);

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

  const validateLines = (lines: typeof store.lines): string | null => {
    const validLines = lines.filter((l) => l.AccountCode.trim() !== "");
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

  const validateCurrentEntry = (): string | null => {
    if (!store.Memo.trim()) {
      return "Remarks/Memo is required.";
    }
    if (!store.DueDate) {
      return "Due Date is required.";
    }
    if (store.PostingDate && store.DueDate < store.PostingDate) {
      return "Due Date cannot be earlier than Posting Date.";
    }
    return validateLines(store.lines);
  };

  const buildJournalEntryPayload = (entry: {
    PostingDate: string;
    DueDate: string;
    TaxDate: string;
    Memo: string;
    Reference: string;
    Reference2: string;
    Reference3: string;
    udfs: Record<string, unknown>;
    lines: typeof store.lines;
  }) => ({
    ReferenceDate: toIsoDateTime(entry.PostingDate),
    DueDate: toIsoDateTime(entry.DueDate),
    TaxDate: toIsoDateTime(entry.TaxDate),
    Memo: entry.Memo,
    Reference: entry.Reference,
    Reference2: entry.Reference2 || undefined,
    Reference3: entry.Reference3 || undefined,
    DeferredTax: "tNO",
    ...entry.udfs,
    JournalEntryLines: entry.lines
      .filter((l) => l.AccountCode.trim() !== "")
      .map((line) => ({
        AccountCode: line.AccountCode,
        Debit: Number(line.Debit) || 0,
        Credit: Number(line.Credit) || 0,
        LineMemo: line.LineMemo || "",
        Reference1: line.Reference1 || undefined,
        Reference2: line.Reference2 || undefined,
        TaxGroup: line.TaxGroup || undefined,
        BPLID: line.BPLid ? line.BPLid : (sessionDefaultBranch != null ? String(sessionDefaultBranch) : undefined),
        ...pickJournalLineExtras(line),
      })),
  });

  const handleAddEntryToExistingVoucher = () => {
    const error = validateCurrentEntry();
    if (error) {
      toast.error(error);
      return;
    }
    store.commitCurrentEntry(sessionDefaultBranch);
    toast.success("Entry added to this voucher. Compose the next entry, or click Create Voucher to save.");
  };

  const handlePost = async () => {
    const error = validateCurrentEntry();
    if (error) {
      toast.error(error);
      return;
    }

    setIsSaving(true);
    try {
      const allEntries = [...store.pendingEntries, store];
      const payload = {
        JournalVoucher: allEntries.map(buildJournalEntryPayload),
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
      fieldAccess={store.fieldAccess}
      udfValues={store.udfs}
      onUdfsChange={store.setUdfs}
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
            {store.pendingEntries.length > 0 && (
              <div className="text-sm text-muted-foreground">
                {store.pendingEntries.length} entr{store.pendingEntries.length === 1 ? "y" : "ies"} already added to this voucher. Composing the next entry below.
              </div>
            )}
            <JournalVoucherHeader isFieldVisible={isFieldVisible} />
            <JournalEntryItems
              lines={store.lines}
              isFieldVisible={isFieldVisible}
              docType={DocumentType.JournalVoucher}
              fieldAccess={store.fieldAccess}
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
            onSecondaryAction={handleAddEntryToExistingVoucher}
            secondaryLabel="Add Entry to Existing Voucher"
          />
        </>
      )}
    </FinancialDocumentLayout>
  );
}
