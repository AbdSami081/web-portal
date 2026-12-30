"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FinancialDocumentLayout } from "@/components/Financials/FinancialDocumentLayout";
import { FinancialFooter } from "@/components/Financials/FinancialFooter";
import { FinancialRecordActions } from "@/components/Financials/FinancialRecordActions";
import { JournalEntryHeader } from "@/components/Financials/JournalEntryHeader";
import { JournalEntryItems } from "@/components/Financials/JournalEntryItems";
import { useJournalEntryDocument } from "@/stores/financial/useJournalEntryDocument";
import { useBranchStore } from "@/stores/useBranchStore";
import { DocumentType } from "@/types/master/DocumentType";
import { pickJournalLineExtras } from "@/lib/sap/helpers/journalPayloadHelper";
import { FINANCIAL_JOURNAL_DEFAULT_VISIBLE_FIELDS } from "@/lib/config/documentFieldsConfig";
import { uploadAttachments } from "@/api+/sap/attachments/attachmentService";
import { GenericModal } from "@/modals/GenericModal";
import {
  getJournalEntryById,
  getJournalEntriesList,
  saveJournalEntry,
  updateJournalEntry,
  JournalEntryListRow,
} from "@/api+/sap/financial/financialService";

const extractApiErrorMessage = (error: any, fallback: string): string =>
  error?.response?.data?.error?.message?.value ||
  (typeof error?.response?.data?.error === "string" ? error.response.data.error : undefined) ||
  error?.response?.data?.message ||
  fallback;

const toIsoDateTime = (value: string) => (value ? `${value}T00:00:00Z` : null);
const toSapBool = (value: boolean) => (value ? "tYES" : "tNO");


export default function JournalEntryPage() {
  const store = useJournalEntryDocument();
  const sessionDefaultBranch = useBranchStore((s) => s.sessionDefaultBranch);

  const [searchValue, setSearchValue] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [listRows, setListRows] = useState<JournalEntryListRow[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listSearch, setListSearch] = useState("");

  const isFieldVisible = (field: string) =>
    store.fieldAccess.includes(field) || FINANCIAL_JOURNAL_DEFAULT_VISIBLE_FIELDS.has(field);

  useEffect(() => {
    if (store.isPosted || sessionDefaultBranch == null) return;
    store.lines.forEach((line, index) => {
      if (!line.BPLid) store.updateLineByIndex(index, { BPLid: String(sessionDefaultBranch) });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionDefaultBranch, store.isPosted]);

  const handleSearch = async () => {
    if (!searchValue.trim()) {
      toast.error("Enter a Journal Entry number to search.");
      return;
    }
    setIsSearching(true);
    try {
      await loadEntry(searchValue.trim());
    } catch (error: any) {
      toast.error(extractApiErrorMessage(error, "Journal Entry not found."));
    } finally {
      setIsSearching(false);
    }
  };

  const handleNew = () => {
    store.reset();
    setSearchValue("");
    setIsEditing(false);
  };

  // SAP opens "List of Journal Entries" on Ctrl+F. Ctrl+Shift+F stays with the Field
  // Inspector, so only the unshifted combination is claimed here.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey &&
          (event.key === "f" || event.key === "F")) {
        event.preventDefault();
        handleOpenList();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadEntry = async (jdtNum: number | string) => {
    const doc = await getJournalEntryById(jdtNum);
    store.loadFromDocument(doc);
    setIsEditing(false);
  };

  // Kept separate from handleOpenList: GenericModal calls onSearch("") after a row is
  // chosen, so if this also re-opened the modal the selection would immediately bounce
  // the list back open instead of loading the entry.
  const fetchList = async (search = "") => {
    setListSearch(search);
    setListLoading(true);
    try {
      setListRows(await getJournalEntriesList(search || undefined));
    } catch (error: any) {
      toast.error(extractApiErrorMessage(error, "Failed to load Journal Entries."));
      setListRows([]);
    } finally {
      setListLoading(false);
    }
  };

  const handleOpenList = (search = "") => {
    setListModalOpen(true);
    void fetchList(search);
  };

  const validateLines = (): string | null => {
    const validLines = store.lines.filter((l) => l.AccountCode.trim() !== "");
    if (validLines.length < 2) {
      return "A Journal Entry needs at least two lines, each with a G/L Account.";
    }
    if (validLines.some((l) => Number(l.Debit) > 0 && Number(l.Credit) > 0)) {
      return "A single line cannot have both Debit and Credit values.";
    }
    if (validLines.some((l) => Number(l.Debit) <= 0 && Number(l.Credit) <= 0)) {
      return "Each line must have either a Debit or a Credit amount.";
    }
    const debitTotal = validLines.reduce((sum, l) => sum + (Number(l.Debit) || 0), 0);
    const creditTotal = validLines.reduce((sum, l) => sum + (Number(l.Credit) || 0), 0);
    if (Math.abs(debitTotal - creditTotal) > 0.0001) {
      return "Total Debit and Total Credit must be equal.";
    }
    return null;
  };

  const buildAttachmentLines = async () => {
    const newAttachments = store.attachments.filter((a) => a.File);
    const existingAttachments = store.attachments.filter((a) => !a.File);
    let uploaded: typeof store.attachments = [];
    if (newAttachments.length > 0) {
      const uploadResults = await uploadAttachments(
        newAttachments.map((a) => a.File as File),
        "JournalEntry"
      );
      uploaded = newAttachments.map((a, index) => ({ ...a, SourcePath: uploadResults[index].path }));
    }
    const all = [...existingAttachments, ...uploaded];
    if (all.length === 0) return undefined;
    return all.map((att) => ({
      FileExtension: att.FileName.split(".").pop(),
      FileName: att.FileName.split(".").slice(0, -1).join("."),
      SourcePath: att.SourcePath,
      UserID: "1",
      FreeText: att.FreeText,
      CopyToTarget: toSapBool(att.CopyToTarget),
    }));
  };

  const handleCreate = async () => {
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
      const attachments2Lines = await buildAttachmentLines();

      const payload: Record<string, unknown> = {
        Series: store.Series ? Number(store.Series) : undefined,
        ReferenceDate: toIsoDateTime(store.PostingDate),
        DueDate: toIsoDateTime(store.DueDate),
        TaxDate: toIsoDateTime(store.TaxDate),
        Memo: store.Memo,
        Reference: store.Reference,
        Reference2: store.Reference2 || undefined,
        Reference3: store.Reference3 || undefined,
        TransactionCode: store.TransactionCode || undefined,
        ProjectCode: store.ProjectCode || undefined,
        Indicator: store.Indicator || undefined,
        BlanketAgreementNumber: store.BlanketAgreementNumber || undefined,
        DeferredTax: "tNO",
        ...store.udfs,
        JournalEntryLines: validLines.map((line, index) => ({
          Line_ID: index,
          AccountCode: line.AccountCode,
          Debit: Number(line.Debit) || 0,
          Credit: Number(line.Credit) || 0,
          FCDebit: 0,
          FCCredit: 0,
          LineMemo: line.LineMemo || "",
          Reference1: line.Reference1 || undefined,
          Reference2: line.Reference2 || undefined,
          BPLID: line.BPLid ? Number(line.BPLid) : (sessionDefaultBranch ?? undefined),
          TaxGroup: line.TaxGroup || undefined,
          ...pickJournalLineExtras(line),
        })),
      };
      if (attachments2Lines) payload.Attachments2_Lines = attachments2Lines;

      const response = await saveJournalEntry(payload);
      const newJdtNum = response?.JdtNum ?? response?.value?.JdtNum ?? response?.data?.JdtNum;
      toast.success(newJdtNum ? `Journal Entry ${newJdtNum} added successfully!` : "Journal Entry added successfully!");
      handleNew();
    } catch (error: any) {
      toast.error(extractApiErrorMessage(error, "Failed to add Journal Entry."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!store.Memo.trim()) {
      toast.error("Remarks/Memo is required.");
      return;
    }
    if (!store.DueDate) {
      toast.error("Due Date is required.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        Memo: store.Memo,
        Reference: store.Reference,
        Reference2: store.Reference2 || undefined,
        Reference3: store.Reference3 || undefined,
        DueDate: toIsoDateTime(store.DueDate),
        ...store.udfs,
      };
      const result = await updateJournalEntry(store.DocEntry, payload);
      if (result.success) toast.success("Journal Entry updated successfully!");
      setIsEditing(false);
    } catch (error: any) {
      toast.error(extractApiErrorMessage(error, "Failed to update Journal Entry."));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrimaryAction = () => {
    if (store.isPosted && !isEditing) {
      setIsEditing(true);
      toast.info("Selected Journal Entry is now editable.");
      return;
    }
    if (store.isPosted && isEditing) {
      void handleUpdate();
      return;
    }
    void handleCreate();
  };

  const primaryLabel = isSaving
    ? store.isPosted ? "Updating..." : "Saving..."
    : store.isPosted
      ? isEditing ? "Update" : "Edit"
      : "Submit";

  const linesLocked = store.isPosted;

  return (
    <FinancialDocumentLayout
      title="Journal Entry"
      docType={DocumentType.JournalEntry}
      docEntry={store.DocEntry}
      onNewDocument={handleNew}
      setFieldAccess={store.setFieldAccess}
      fieldAccess={store.fieldAccess}
      udfValues={store.udfs}
      onUdfsChange={store.setUdfs}
    >
      <div className="p-6 flex flex-col gap-4">
        <JournalEntryHeader
          isFieldVisible={isFieldVisible}
          isPosted={store.isPosted}
          isEditing={isEditing}
          searchSlot={
            <FinancialRecordActions
              value={searchValue}
              onValueChange={setSearchValue}
              onSearch={handleSearch}
              onOpenList={() => handleOpenList()}
              isSearching={isSearching}
              isListLoading={listLoading}
            />
          }
        />
        <JournalEntryItems
          lines={store.lines}
          isFieldVisible={isFieldVisible}
          docType={DocumentType.JournalEntry}
          fieldAccess={store.fieldAccess}
          disabled={linesLocked}
          onAddLine={() => store.addLine(sessionDefaultBranch)}
          onRemoveLine={store.removeLine}
          onPatchLine={store.updateLineByIndex}
          onAddLines={(newLines) => store.addLines(newLines, sessionDefaultBranch)}
          onCopyDown={store.copyFieldToLinesBelow}
          attachments={store.attachments}
          onAddAttachment={store.addAttachment}
          onRemoveAttachment={store.removeAttachment}
          onUpdateAttachment={store.updateAttachment}
        />
      </div>
      <FinancialFooter
        onPrimaryAction={handlePrimaryAction}
        primaryLabel={primaryLabel}
        disabled={isSaving}
      />

      <GenericModal
        open={listModalOpen}
        onClose={() => setListModalOpen(false)}
        data={listRows.map((row) => ({
          JdtNum: row.JdtNum,
          Number: row.Number,
          RefDate: row.RefDate ? String(row.RefDate).split("T")[0] : "",
          Memo: row.Memo,
          Ref1: row.Ref1,
          UserName: row.UserName,
        }))}
        isLoading={listLoading}
        onSearch={(value: string) => void fetchList(value)}
        searchValue={listSearch}
        onSelect={async (value) => {
          setListModalOpen(false);
          try {
            await loadEntry(value);
          } catch (error: any) {
            toast.error(extractApiErrorMessage(error, "Failed to load Journal Entry."));
          }
        }}
        columns={[
          { key: "Number", label: "Number" },
          { key: "JdtNum", label: "Trans. No." },
          { key: "RefDate", label: "Date" },
          { key: "Memo", label: "Details" },
          { key: "Ref1", label: "Ref. 1" },
          { key: "UserName", label: "User" },
        ]}
        title="List of Journal Entries"
        getSelectValue={(item: any) => item.JdtNum}
      />
    </FinancialDocumentLayout>
  );
}
