import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { JournalEntryLine, JournalEntryAttachment } from "@/stores/financial/useJournalEntryDocument";
import { todayLocal } from "@/lib/date/todayLocal";

export interface JournalEntrySnapshot {
  PostingDate: string;
  DueDate: string;
  TaxDate: string;
  Memo: string;
  Reference: string;
  Reference2: string;
  Reference3: string;
  udfs: Record<string, unknown>;
  lines: JournalEntryLine[];
}

interface JournalVoucherDocumentStore {
  DraftId: string | null;
  PostedDocEntry: number;
  PostingDate: string;
  DueDate: string;
  TaxDate: string;
  Memo: string;
  Reference: string;
  Reference2: string;
  Reference3: string;
  lines: JournalEntryLine[];
  attachments: JournalEntryAttachment[];
  fieldAccess: string[];
  pendingEntries: JournalEntrySnapshot[];
  udfs: Record<string, unknown>;

  setFieldAccess: (fields: string[]) => void;
  setUdfs: (values: Record<string, unknown>) => void;
  setField: <K extends "PostingDate" | "DueDate" | "TaxDate" | "Memo" | "Reference" | "Reference2" | "Reference3">(
    field: K,
    value: string
  ) => void;
  addLine: (defaultBranch?: number | null) => void;
  removeLine: (index: number) => void;
  updateLineByIndex: (index: number, updated: Partial<JournalEntryLine>) => void;
  copyFieldToLinesBelow: (fromIndex: number, field: keyof JournalEntryLine, value: unknown) => void;
  addAttachment: (file: File) => void;
  removeAttachment: (lineNum: number) => void;
  updateAttachment: (lineNum: number, updated: Partial<JournalEntryAttachment>) => void;
  loadDraft: (draft: { draftId: string; header: Record<string, string>; lines: JournalEntryLine[] }) => void;
  commitCurrentEntry: (defaultBranch?: number | null) => void;
  reset: () => void;
}

const today = () => todayLocal();

const emptyLine = (id: number, defaultBranch?: number | null): JournalEntryLine => ({
  LineId: id,
  AccountCode: "",
  AccountName: "",
  ControlAccount: "",
  Debit: "",
  Credit: "",
  BPLid: defaultBranch != null ? String(defaultBranch) : "",
  LineMemo: "",
  TaxGroup: "",
  Reference1: "",
  Reference2: "",
});

const initialState = {
  DraftId: null as string | null,
  PostedDocEntry: 0,
  PostingDate: today(),
  DueDate: today(),
  TaxDate: today(),
  Memo: "",
  Reference: "",
  Reference2: "",
  Reference3: "",
  lines: [emptyLine(0), emptyLine(1)],
  attachments: [] as JournalEntryAttachment[],
  fieldAccess: [],
  pendingEntries: [] as JournalEntrySnapshot[],
  udfs: {} as Record<string, unknown>,
};

export const useJournalVoucherDocument = create<JournalVoucherDocumentStore>()(
  devtools((set, get) => ({
    ...initialState,

    setFieldAccess: (fields) => set({ fieldAccess: fields }),
    setUdfs: (values) => set({ udfs: values }),
    setField: (field, value) => set({ [field]: value } as any),

    addLine: (defaultBranch) => set((s) => ({ lines: [...s.lines, emptyLine(s.lines.length, defaultBranch)] })),

    removeLine: (index) => set((s) => ({ lines: s.lines.filter((_, i) => i !== index) })),

    updateLineByIndex: (index, updated) =>
      set((s) => {
        if (index < 0 || index >= s.lines.length) return s;
        const lines = [...s.lines];
        lines[index] = { ...lines[index], ...updated };
        return { lines };
      }),

    copyFieldToLinesBelow: (fromIndex, field, value) =>
      set((s) => ({
        lines: s.lines.map((line, i) => (i > fromIndex ? { ...line, [field]: value } : line)),
      })),

    addAttachment: (file) => {
      const { attachments } = get();
      const newLineNum = attachments.length > 0 ? Math.max(...attachments.map((a) => a.LineNum)) + 1 : 1;
      set({
        attachments: [
          ...attachments,
          {
            LineNum: newLineNum,
            SourcePath: process.env.NEXT_PUBLIC_ATTACHMENT_SOURCE_PATH || "",
            FileName: file.name,
            AttachmentDate: today(),
            FreeText: "",
            CopyToTarget: false,
            File: file,
          },
        ],
      });
    },

    removeAttachment: (lineNum) =>
      set((s) => ({ attachments: s.attachments.filter((a) => a.LineNum !== lineNum) })),

    updateAttachment: (lineNum, updated) =>
      set((s) => ({
        attachments: s.attachments.map((a) => (a.LineNum === lineNum ? { ...a, ...updated } : a)),
      })),

    loadDraft: (draft) =>
      set({
        DraftId: draft.draftId,
        PostingDate: draft.header.PostingDate || today(),
        DueDate: draft.header.DueDate || today(),
        TaxDate: draft.header.TaxDate || today(),
        Memo: draft.header.Memo || "",
        Reference: draft.header.Reference || "",
        Reference2: draft.header.Reference2 || "",
        Reference3: draft.header.Reference3 || "",
        lines: draft.lines.length > 0 ? draft.lines : [emptyLine(0), emptyLine(1)],
      }),

    commitCurrentEntry: (defaultBranch) =>
      set((s) => ({
        pendingEntries: [
          ...s.pendingEntries,
          {
            PostingDate: s.PostingDate,
            DueDate: s.DueDate,
            TaxDate: s.TaxDate,
            Memo: s.Memo,
            Reference: s.Reference,
            Reference2: s.Reference2,
            Reference3: s.Reference3,
            udfs: s.udfs,
            lines: s.lines,
          },
        ],
        PostingDate: today(),
        DueDate: today(),
        TaxDate: today(),
        Memo: "",
        Reference: "",
        Reference2: "",
        Reference3: "",
        udfs: {},
        lines: [emptyLine(0, defaultBranch), emptyLine(1, defaultBranch)],
      })),

    // fieldAccess is loaded once per page mount by useDocumentFieldAccess - resetting it
    // here would blank every field on the form until a remount, so carry it over.
    reset: () =>
      set((s) => ({
        ...initialState,
        fieldAccess: s.fieldAccess,
        lines: [emptyLine(0), emptyLine(1)],
        attachments: [],
        pendingEntries: [],
        udfs: {},
      })),
  }))
);
