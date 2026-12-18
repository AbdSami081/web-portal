import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface JournalEntryLine {
  LineId: number;
  AccountCode: string;
  AccountName: string;
  ControlAccount: string;
  Debit: string;
  Credit: string;
  BPLid: string;
  LineMemo: string;
  TaxGroup: string;
}

export interface JournalEntryAttachment {
  LineNum: number;
  SourcePath: string;
  FileName: string;
  AttachmentDate: string;
  FreeText: string;
  CopyToTarget: boolean;
  File?: File;
}

interface JournalEntryDocumentStore {
  DocEntry: number;
  Series: string;
  Number: string;
  PostingDate: string;
  DueDate: string;
  TaxDate: string;
  Memo: string;
  Reference: string;
  Reference2: string;
  Reference3: string;
  TransactionCode: string;
  ProjectCode: string;
  Indicator: string;
  BlanketAgreementNumber: string;
  Origin: string;
  OriginNo: string;
  lines: JournalEntryLine[];
  attachments: JournalEntryAttachment[];
  fieldAccess: string[];
  isPosted: boolean;

  setFieldAccess: (fields: string[]) => void;
  setField: <
    K extends
      | "Series"
      | "Number"
      | "PostingDate"
      | "DueDate"
      | "TaxDate"
      | "Memo"
      | "Reference"
      | "Reference2"
      | "Reference3"
      | "TransactionCode"
      | "ProjectCode"
      | "Indicator"
      | "BlanketAgreementNumber"
  >(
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
  loadFromDocument: (doc: any) => void;
  reset: () => void;
}

const today = () => new Date().toISOString().split("T")[0];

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
});

const initialState = {
  DocEntry: 0,
  Series: "",
  Number: "",
  PostingDate: today(),
  DueDate: today(),
  TaxDate: today(),
  Memo: "",
  Reference: "",
  Reference2: "",
  Reference3: "",
  TransactionCode: "",
  ProjectCode: "",
  Indicator: "",
  BlanketAgreementNumber: "",
  Origin: "",
  OriginNo: "",
  lines: [emptyLine(0), emptyLine(1)],
  attachments: [] as JournalEntryAttachment[],
  fieldAccess: [],
  isPosted: false,
};

export const useJournalEntryDocument = create<JournalEntryDocumentStore>()(
  devtools((set, get) => ({
    ...initialState,

    setFieldAccess: (fields) => set({ fieldAccess: fields }),
    setField: (field, value) => set({ [field]: value } as any),

    addLine: (defaultBranch) =>
      set((s) => ({ lines: [...s.lines, emptyLine(s.lines.length, defaultBranch)] })),

    removeLine: (index) =>
      set((s) => ({ lines: s.lines.filter((_, i) => i !== index) })),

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

    loadFromDocument: (doc) => {
      const rawLines = doc.JournalEntryLines || [];
      const lines: JournalEntryLine[] = rawLines.map((line: any, idx: number) => ({
        LineId: idx,
        AccountCode: line.AccountCode || "",
        AccountName: "",
        ControlAccount: line.ControlAccount || "",
        Debit: line.Debit ? String(line.Debit) : "",
        Credit: line.Credit ? String(line.Credit) : "",
        BPLid: line.BPLID !== undefined && line.BPLID !== null ? String(line.BPLID) : "",
        LineMemo: line.LineMemo || "",
        TaxGroup: line.TaxGroup || "",
      }));

      const attachments: JournalEntryAttachment[] = (doc.Attachments_Lines?.Attachments2_Lines || []).map((att: any) => ({
        LineNum: att.LineNum,
        SourcePath: att.SourcePath || att.TargetPath || "",
        FileName: att.FileExtension ? `${att.FileName}.${att.FileExtension}` : att.FileName,
        AttachmentDate: att.AttachmentDate ? String(att.AttachmentDate).split("T")[0] : today(),
        FreeText: att.FreeText || "",
        CopyToTarget: att.CopyToTarget === "tYES" || att.CopyToTargetDoc === "tYES",
      }));

      set({
        DocEntry: doc.JdtNum ?? doc.TransId ?? 0,
        Series: doc.Series !== undefined ? String(doc.Series) : "",
        Number: doc.Number !== undefined ? String(doc.Number) : "",
        PostingDate: doc.ReferenceDate ? String(doc.ReferenceDate).split("T")[0] : today(),
        DueDate: doc.DueDate ? String(doc.DueDate).split("T")[0] : today(),
        TaxDate: doc.TaxDate ? String(doc.TaxDate).split("T")[0] : today(),
        Memo: doc.Memo || "",
        Reference: doc.Reference || "",
        Reference2: doc.Reference2 || "",
        Reference3: doc.Reference3 || "",
        TransactionCode: doc.TransactionCode || "",
        ProjectCode: doc.ProjectCode || "",
        Indicator: doc.Indicator || "",
        BlanketAgreementNumber: doc.BlanketAgreementNumber || "",
        Origin: doc.OriginalJournal || "",
        OriginNo: doc.Original !== undefined && doc.Original !== null ? String(doc.Original) : "",
        lines: lines.length > 0 ? lines : [emptyLine(0), emptyLine(1)],
        attachments,
        isPosted: true,
      });
    },

    // fieldAccess is loaded once per page mount by useDocumentFieldAccess - resetting it
    // here would blank every field on the form until a remount, so carry it over.
    reset: () =>
      set((s) => ({
        ...initialState,
        fieldAccess: s.fieldAccess,
        lines: [emptyLine(0), emptyLine(1)],
        attachments: [],
      })),
  }))
);
