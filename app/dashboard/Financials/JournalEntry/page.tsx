"use client";

import {
  saveJournalEntry,
  updateJournalEntry,
  getJournalEntries,
  getJournalEntryById,
  getJournalChartOfAccounts as getChartOfAccounts,
  fetchFreightWithCharges,
} from "@/api+/sap/financial/financialService";
import { FinancialDocumentLayout } from "@/components/Financials/FinancialDocumentLayout";
import { FinancialFooter } from "@/components/Financials/FinancialFooter";
import { FinancialRecordActions } from "@/components/Financials/FinancialRecordActions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useForm,
  useFieldArray,
  useController,
  useWatch,
  Controller,
  type Control,
} from "react-hook-form";
import { Search, List, Plus, Trash2, FolderOpen, FolderClosed, Eye, CalendarIcon } from "lucide-react";
import JournalVoucherScreen from "@/app/dashboard/Financials/JournalVoucherEntry/drafts/page";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { JournalVoucher } from "@/types/sales/journalVoucher.type";
import { toast } from "sonner";



const toDisplayDate = (isoString: string) => {
  if (!isoString) return "";
  const datePart = isoString.split("T")[0];
  const [year, month, day] = datePart.split("-");
  if (!year || !month || !day) return "";
  return `${day}/${month}/${year}`;
};

const fromDisplayDate = (displayValue: string) => {
  const match = displayValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return displayValue;
  const [, day, month, year] = match;
  return `${year}-${month}-${day}T00:00:00Z`;
};

const toIsoDateTime = (value: string | null | undefined) => {
  if (!value) return null;
  if (value.includes("T")) return value;
  return `${value}T00:00:00Z`;
};

const extractDateOnly = (value: string | null | undefined) => {
  if (!value) return "";
  return value.split("T")[0];
};

const isoDateOnlyToDisplay = (isoDateOnly: string) => {
  if (!isoDateOnly) return "";
  const [year, month, day] = isoDateOnly.split("-");
  if (!year || !month || !day) return "";
  return `${day}/${month}/${year}`;
};

const toAttachmentDateFormat = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const displayToIsoDateOnly = (displayValue: string) => {
  const match = displayValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return "";
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
};

const extractApiErrorMessage = (error: any, fallback: string): string => {
  return (
    error?.response?.data?.error?.message?.value ||
    (typeof error?.response?.data?.error === "string"
      ? error.response.data.error
      : undefined) ||
    error?.response?.data?.message ||
    fallback
  );
};


const getEmptyFormData = () => ({
  VoucherNo: "",
  Series: "",
  Number: "",
  PostingDate: "",
  DueDate: "",
  DocDate: "",
  Remarks: "",
  Origin: "",
  OriginNo: "",
  TransNo: "",
  TemplateType: "",
  Template: "",
  Indicator: "",
  Project: "",
  TransCode: "",
  Ref1: "",
  Ref2: "",
  Ref3: "",
  RevaluationReportingExchRate: false,
  Reverse: false,
  AdjTransPeriod13: false,
  AutomaticTax: false,
  ManageDeferredTax: false,
  ManageWTax: false,
});

const emptyLine = (id: number): JournalVoucher => ({
  id,
  GLAcctCode: "",
  GLAcctName: "",
  Debit: "",
  Credit: "",
  BPLID: "5",
  RemarksTemplate: "",
  TaxGroup: "",
  FederalTaxId: "",
  ReceiptNumber: "",
  TaxAmount: "",
  GrossValue: "",
  BaseAmount: "",
  PrimaryFormItem: "",
  Departments: "",
  LineOfBusiness: "",
  Plant: "",
  Commercial: "",
  Payment: "N",
});

type HeaderValues = ReturnType<typeof getEmptyFormData>;
type FormValues = HeaderValues & { lines: JournalVoucher[] };

const DEFAULT_VALUES: FormValues = {
  ...getEmptyFormData(),
  VoucherNo: "6",
  Series: "Primary",
  PostingDate: "2020-02-29",
  DueDate: "2020-02-29",
  DocDate: "2020-02-29",
  Remarks: "Incoming Payments - C70000",
  TransNo: "1",
  Ref1: "557",
  lines: [
    { ...emptyLine(1), GLAcctCode: "110020", Debit: "299.68", Credit: "0" },
    { ...emptyLine(2), GLAcctCode: "340000", Debit: "0", Credit: "299.68" },
  ],
};


const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-0">
    <label className="text-sm">{label}</label>
    {children}
  </div>
);

type DateName = "PostingDate" | "DueDate" | "DocDate";


function DateField({
  control,
  name,
  label,
  disabled,
}: {
  control: Control<FormValues>;
  name: DateName;
  label: string;
  disabled?: boolean;
}) {
  const { field } = useController({ control, name });
  const [text, setText] = useState(toDisplayDate(String(field.value ?? "")));
  const pickerRef = React.useRef<HTMLInputElement>(null);

  
  useEffect(() => {
    setText(toDisplayDate(String(field.value ?? "")));
  }, [field.value]);

  const commit = (raw: string) => {
    setText(raw);
    if (raw === "") {
      field.onChange("");
      return;
    }
    const iso = fromDisplayDate(raw);
    if (iso !== raw) field.onChange(iso);
  };

  return (
    <Field label={label}>
      <div className="relative flex items-center w-32">
        <Input
          type="text"
          placeholder="DD/MM/YYYY"
          value={text}
          onChange={(e) => commit(e.target.value)}
          onBlur={field.onBlur}
          className="h-7 w-full pr-7"
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => pickerRef.current?.showPicker?.()}
          className="absolute right-1.5 flex h-4 w-4 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          tabIndex={-1}
          aria-label="Open calendar"
          disabled={disabled}
        >
          <CalendarIcon className="h-3.5 w-3.5" />
        </button>
        <input
          ref={pickerRef}
          type="date"
          value={displayToIsoDateOnly(text)}
          onChange={(e) => e.target.value && commit(isoDateOnlyToDisplay(e.target.value))}
          className="sr-only"
          tabIndex={-1}
          disabled={disabled}
        />
      </div>
    </Field>
  );
}

type SelectName = "TemplateType" | "Indicator" | "TransCode";

function SelectField({
  control,
  name,
  label,
  placeholder,
  options,
  disabled,
}: {
  control: Control<FormValues>;
  name: SelectName;
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <Field label={label}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger className="h-7 w-32">
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </Field>
  );
}

type BoolName =
  | "RevaluationReportingExchRate"
  | "Reverse"
  | "AdjTransPeriod13"
  | "AutomaticTax"
  | "ManageDeferredTax"
  | "ManageWTax";

function CheckField({
  control,
  name,
  label,
  disabled,
  readOnly,
  muted,
}: {
  control: Control<FormValues>;
  name: BoolName;
  label: string;
  disabled?: boolean;
  readOnly?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Checkbox
            checked={!!field.value}
            onCheckedChange={readOnly ? undefined : (v) => field.onChange(!!v)}
            disabled={disabled}
          />
        )}
      />
      <label className={`text-sm ${muted ? "text-muted-foreground" : ""}`}>{label}</label>
    </div>
  );
}



type DraftSource = "entry" | "voucher";
const THIS_SOURCE: DraftSource = "entry";

type JournalVoucherDraft = {
  draftId?: string;
  source: DraftSource;
  header: Partial<HeaderValues>;
  lines: Array<{
    LineNo?: number;
    GLAcctCode?: string;
    GLAcctName?: string;
    Debit?: string | number;
    Credit?: string | number;
    RemarksTemplate?: string;
    TaxGroup?: string;
    FederalTaxId?: string;
    ReceiptNumber?: string;
    TaxAmount?: string | number;
    GrossValue?: string | number;
    BaseAmount?: string | number;
    PrimaryFormItem?: string | number;
    Departments?: string;
    LineOfBusiness?: string;
    Branch?: string;
    Plant?: string;
    Commercial?: string;
    Payment?: string;
  }>;
  totals?: { Debit?: number; Credit?: number };
  createdAt?: string;
  status?: string;
};

const DRAFTS_STORAGE_KEY = "journal-entry-drafts";
const VOUCHER_DRAFTS_STORAGE_KEY = "journal-voucher-entry-drafts";
const DRAFT_RESUME_ID_KEY = "journal-entry-resume-id";
const POSTED_JOURNAL_ENTRY_KEY = "journal-entry-posted-list";

const generateDraftId = () =>
  `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const getDraftIdentifier = (draft?: Partial<JournalVoucherDraft> | null) => {
  if (!draft) return null;
  return (
    draft.draftId ??
    draft.header?.VoucherNo ??
    draft.header?.Number ??
    draft.header?.TransNo ??
    draft.createdAt ??
    null
  );
};

const getStoredDrafts = (): JournalVoucherDraft[] => {
  try {
    const entryDrafts = sessionStorage.getItem(DRAFTS_STORAGE_KEY);
    const voucherDrafts = sessionStorage.getItem(VOUCHER_DRAFTS_STORAGE_KEY);

    const parsedEntryDrafts = entryDrafts ? (JSON.parse(entryDrafts) as JournalVoucherDraft[]) : [];
    const parsedVoucherDrafts = voucherDrafts ? (JSON.parse(voucherDrafts) as JournalVoucherDraft[]) : [];

    const mergedDrafts = [...parsedEntryDrafts, ...parsedVoucherDrafts];
    return mergedDrafts.filter((draft, index, array) => {
      const currentIdentifier = getDraftIdentifier(draft);
      return (
        array.findIndex((item) => getDraftIdentifier(item) === currentIdentifier) === index
      );
    });
  } catch {
    return [];
  }
};

const setStoredDrafts = (drafts: JournalVoucherDraft[]) => {
  sessionStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
};

const getEntryIdentifier = (entry: any): string | null => {
  if (!entry) return null;

  const normalized = entry?.value ?? entry?.data ?? entry ?? {};
  const header = normalized.header ?? normalized.Header ?? normalized;

  const candidate =
    normalized.JdtNum ??
    normalized.TransId ??
    normalized.DocEntry ??
    normalized.Number ??
    normalized.VoucherNo ??
    header?.JdtNum ??
    header?.TransId ??
    header?.DocEntry ??
    header?.Number ??
    header?.VoucherNo ??
    null;

  return candidate != null && String(candidate).trim() !== "" ? String(candidate) : null;
};

const getPostedJournalEntries = (): any[] => {
  try {
    const raw = localStorage.getItem(POSTED_JOURNAL_ENTRY_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
    return parsed ? [parsed] : [];
  } catch {
    return [];
  }
};

const setPostedJournalEntry = (entry: any) => {
  try {
    const normalized = entry?.value ?? entry?.data ?? entry ?? {};
    const existing = getPostedJournalEntries();
    const entryIdentifier = getEntryIdentifier(normalized);

    const mergedEntry = {
      ...normalized,
      source: THIS_SOURCE,
      status: "Posted",
      draftId:
        normalized.draftId ??
        normalized.JdtNum ??
        normalized.VoucherNo ??
        normalized.DocEntry ??
        normalized.TransId ??
        normalized.Number ??
        generateDraftId(),
    };

    const updated = entryIdentifier
      ? [mergedEntry, ...existing.filter((item) => getEntryIdentifier(item) !== entryIdentifier)]
      : [mergedEntry, ...existing];

    localStorage.setItem(POSTED_JOURNAL_ENTRY_KEY, JSON.stringify(updated));
  } catch {
    localStorage.setItem(
      POSTED_JOURNAL_ENTRY_KEY,
      JSON.stringify([
        { ...(entry?.value ?? entry?.data ?? entry ?? {}), source: THIS_SOURCE, status: "Posted" },
      ])
    );
  }
};



const headerFromDraft = (h: JournalVoucherDraft["header"]): HeaderValues => {
  const empty = getEmptyFormData();
  const next: any = { ...empty };
  (Object.keys(empty) as (keyof HeaderValues)[]).forEach((k) => {
    const v = (h as any)?.[k];
    next[k] = typeof empty[k] === "boolean" ? !!v : v || "";
  });
  return next as HeaderValues;
};

const draftLinesToForm = (lines: JournalVoucherDraft["lines"]): JournalVoucher[] => {
  const mapped = (lines || []).map((line, index) => ({
    ...emptyLine(index + 1),
    GLAcctCode: line.GLAcctCode || "",
    GLAcctName: line.GLAcctName || "",
    Debit: line.Debit != null ? String(line.Debit) : "0",
    Credit: line.Credit != null ? String(line.Credit) : "0",
    BPLID: line.Branch ? String(line.Branch) : "5",
    RemarksTemplate: line.RemarksTemplate || "",
    TaxGroup: line.TaxGroup || "",
    FederalTaxId: line.FederalTaxId || "",
    ReceiptNumber: line.ReceiptNumber || "",
    TaxAmount: line.TaxAmount != null ? String(line.TaxAmount) : "",
    GrossValue: line.GrossValue != null ? String(line.GrossValue) : "",
    BaseAmount: line.BaseAmount != null ? String(line.BaseAmount) : "",
    PrimaryFormItem: line.PrimaryFormItem != null ? String(line.PrimaryFormItem) : "",
    Departments: line.Departments || "",
    LineOfBusiness: line.LineOfBusiness || "",
    Plant: line.Plant || "",
    Commercial: line.Commercial || "",
    Payment: line.Payment || "N",
  }));
  return mapped.length ? mapped : [emptyLine(1)];
};

const formLinesToDraft = (lines: JournalVoucher[]): JournalVoucherDraft["lines"] =>
  lines.map((line, index) => ({
    LineNo: index + 1,
    GLAcctCode: line.GLAcctCode,
    GLAcctName: line.GLAcctName,
    Debit: line.Debit,
    Credit: line.Credit,
    RemarksTemplate: line.RemarksTemplate,
    TaxGroup: line.TaxGroup,
    FederalTaxId: line.FederalTaxId,
    ReceiptNumber: line.ReceiptNumber,
    TaxAmount: line.TaxAmount,
    GrossValue: line.GrossValue,
    BaseAmount: line.BaseAmount,
    PrimaryFormItem: line.PrimaryFormItem,
    Departments: line.Departments,
    LineOfBusiness: line.LineOfBusiness,
    Branch: line.BPLID,
    Plant: line.Plant,
    Commercial: line.Commercial,
    Payment: line.Payment,
  }));

const sumLines = (lines: JournalVoucher[]) =>
  (lines ?? []).reduce(
    (acc, l) => {
      acc.debit += Number(l?.Debit) || 0;
      acc.credit += Number(l?.Credit) || 0;
      return acc;
    },
    { debit: 0, credit: 0 }
  );


const COLUMNS = [
  { key: "GLAcctCode", label: "G/L Acct/BP Code", w: "min-w-[130px]" },
  { key: "GLAcctName", label: "G/L Acct/BP Name", w: "min-w-[160px]" },
  { key: "Debit", label: "Debit", w: "min-w-[90px]", right: true },
  { key: "Credit", label: "Credit", w: "min-w-[90px]", right: true },
  { key: "RemarksTemplate", label: "Remarks Template", w: "min-w-[150px]" },
  { key: "TaxGroup", label: "Tax Group", w: "min-w-[110px]" },
  { key: "FederalTaxId", label: "Federal Tax ID", w: "min-w-[120px]" },
  { key: "ReceiptNumber", label: "Receipt Number", w: "min-w-[130px]" },
  { key: "TaxAmount", label: "Tax Amount", w: "min-w-[100px]", right: true },
  { key: "GrossValue", label: "Gross Value", w: "min-w-[100px]", right: true },
  { key: "BaseAmount", label: "Base Amount", w: "min-w-[110px]", right: true },
  { key: "PrimaryFormItem", label: "Primary Form Item", w: "min-w-[130px]" },
  { key: "Departments", label: "Departments", w: "min-w-[120px]" },
  { key: "LineOfBusiness", label: "Line of Business", w: "min-w-[130px]" },
  { key: "BPLID", label: "Branch", w: "min-w-[90px]" },
  { key: "Plant", label: "Plant", w: "min-w-[90px]" },
  { key: "Commercial", label: "Commercial", w: "min-w-[110px]" },
  { key: "Payment", label: "Paym...", w: "min-w-[80px]" },
] as const;

type GlAccount = {
  code: string;
  name: string;
  balance: number;
  category: string;
  isPostable: boolean;
};



export default function JournalVoucherEntryPage() {
  const router = useRouter();


  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { isSubmitting },
  } = useForm<FormValues>({ defaultValues: DEFAULT_VALUES });

  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const watchedLines = useWatch({ control, name: "lines" });
  const totals = sumLines(watchedLines);

  /* ---------------- non-form UI state ---------------- */
  const [searchValue, setSearchValue] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isAddingHeader, setIsAddingHeader] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [journalEntries, setJournalEntries] = useState<any[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);
  const [selectedJournalEntry, setSelectedJournalEntry] = useState<any>(null);
  const [loadedPostedEntry, setLoadedPostedEntry] = useState<any>(null);
  const [journalSearch, setJournalSearch] = useState("");
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountModalLineIndex, setAccountModalLineIndex] = useState<number | null>(null);
  const [accountSearch, setAccountSearch] = useState("");
  const [glAccounts, setGlAccounts] = useState<GlAccount[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [selectedGlAccount, setSelectedGlAccount] = useState<GlAccount | null>(null);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [isDraftWorkflow, setIsDraftWorkflow] = useState(false);
  const [showVoucherScreen, setShowVoucherScreen] = useState(false);
  const [taxGroups, setTaxGroups] = useState<any[]>([]);
  const [isLoadingTaxGroups, setIsLoadingTaxGroups] = useState(false);

  
  type Attachment = {
    id: number;
    TargetPath: string;
    FileName: string;
    AttachmentDate: string;
    FreeText: string;
    CopyToTarget: boolean;
    file?: File;
  };
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<number | null>(null);
  const attachmentFileInputRef = React.useRef<HTMLInputElement>(null);

  const canEdit = isAddingHeader || isEditing;

  const resetTo = (header?: Partial<HeaderValues>, lines?: JournalVoucher[]) =>
    reset({ ...getEmptyFormData(), ...header, lines: lines ?? [emptyLine(1)] });

  const createDraftData = (values: FormValues): JournalVoucherDraft => {
    const { lines, ...header } = values;
    const t = sumLines(lines);
    return {
      draftId: currentDraftId || generateDraftId(),
      source: THIS_SOURCE,
      header,
      lines: formLinesToDraft(lines),
      totals: { Debit: t.debit, Credit: t.credit },
      createdAt: new Date().toISOString(),
    };
  };

  const loadDraftIntoForm = (draft: JournalVoucherDraft) => {
    if (!draft || !draft.header) return;

    setCurrentDraftId(draft.draftId || null);
    resetTo(headerFromDraft(draft.header), draftLinesToForm(draft.lines));

    setIsAddingHeader(true);
    setIsEditing(false);
    setIsDraftWorkflow(true);
    setSearchValue("");
    setSelectedJournalEntry(null);
  };

  useEffect(() => {
    const resumeId = sessionStorage.getItem(DRAFT_RESUME_ID_KEY);
    if (!resumeId) return;

    sessionStorage.removeItem(DRAFT_RESUME_ID_KEY);

    const drafts = getStoredDrafts();
    const draft = drafts.find(
      (d) =>
        String(getDraftIdentifier(d) ?? "") === String(resumeId) ||
        String(d.draftId ?? "") === String(resumeId) ||
        String(d.header?.VoucherNo ?? "") === String(resumeId) ||
        String(d.header?.Number ?? "") === String(resumeId) ||
        String(d.header?.TransNo ?? "") === String(resumeId)
    );
    if (!draft) return;

    try {
      loadDraftIntoForm(draft);
      toast.success("Draft loaded into Journal Voucher.");
    } catch (error) {
      console.error("Failed to load stored draft:", error);
    }
  }, []);


  const recalcTax = (index: number) => {
    const line = getValues(`lines.${index}`);
    if (!line) return;

    const debit = Number(line.Debit) || 0;
    const credit = Number(line.Credit) || 0;
    const group = taxGroups.find((g) => String(g.Code) === String(line.TaxGroup));
    const rate = Number(group?.Rate) || 0;
    const base = debit > 0 ? debit : credit;

    setValue(`lines.${index}.TaxAmount`, ((base * rate) / 100).toFixed(2));
  };


  const handleAmountChange = (index: number, field: "Debit" | "Credit") => {
    const value = getValues(`lines.${index}.${field}`);
    const nextIndex = index + 1;

    if (getValues(`lines.${nextIndex}`)) {
      const mirrored = field === "Debit" ? "Credit" : "Debit";
      setValue(`lines.${nextIndex}.${mirrored}`, Number(value) > 0 ? value : "");
      recalcTax(nextIndex);
    }
    recalcTax(index);
  };

  const addLine = () => {
    if (!isAddingHeader) return;
    append(emptyLine(fields.length + 1));
  };

  const removeLine = (index: number) => {
    if (!isAddingHeader || fields.length <= 1) return;
    remove(index);
  };



  const validateForm = (values: FormValues): string | null => {
    const { lines } = values;

    if (!values.PostingDate || !values.DueDate || !values.DocDate) {
      return "Please fill Posting Date, Due Date, Doc Date and Tax Date.";
    }

    const postingDateOnly = extractDateOnly(values.PostingDate);
    const dueDateOnly = extractDateOnly(values.DueDate);
    const docDateOnly = extractDateOnly(values.DocDate);

    if (dueDateOnly < postingDateOnly) return "Due Date cannot be earlier than Posting Date.";
    if (docDateOnly < postingDateOnly) return "Doc. Date cannot be earlier than Posting Date.";
    if (!values.Remarks.trim()) return "Remarks/Memo is required.";
    if (lines.length === 0 || lines.some((l) => !l.GLAcctCode.trim())) {
      return "Every line needs a G/L Account Code.";
    }
    if (lines.some((l) => !l.BPLID || Number(l.BPLID) <= 0)) {
      return "Every line needs a valid Branch (BPLID). 0 is not allowed.";
    }
    if (lines.find((l) => Number(l.Debit) > 0 && Number(l.Credit) > 0)) {
      return "A single line cannot have both Debit and Credit values.";
    }
    if (lines.find((l) => Number(l.Debit) <= 0 && Number(l.Credit) <= 0)) {
      return "Each line must have either Debit or Credit filled.";
    }
    if (lines.length < 2) return "Journal entry needs at least two lines.";

    const t = sumLines(lines);
    if (t.debit !== t.credit) return "Total Debit and Total Credit must be equal.";
    if (t.debit === 0 && t.credit === 0) return "Enter an amount in at least one line.";

    return null;
  };

  const buildPayload = (values: FormValues) => {
    const postingDateOnly = extractDateOnly(values.PostingDate);
    let dueDateOnly = extractDateOnly(values.DueDate);
    let docDateOnly = extractDateOnly(values.DocDate);

    if (postingDateOnly && (!dueDateOnly || dueDateOnly < postingDateOnly)) {
      dueDateOnly = postingDateOnly;
    }
    if (postingDateOnly && (!docDateOnly || docDateOnly < postingDateOnly)) {
      docDateOnly = postingDateOnly;
    }

    return {
      ReferenceDate: toIsoDateTime(postingDateOnly || values.PostingDate),
      DueDate: toIsoDateTime(dueDateOnly || values.DueDate),
      DocDate: toIsoDateTime(docDateOnly || values.DocDate),
      TaxDate: toIsoDateTime(postingDateOnly || values.PostingDate),
      Memo: values.Remarks,
      Reference: values.Ref1,
      JournalEntryLines: values.lines.map((line, index) => ({
        Line_ID: index,
        AccountCode: line.GLAcctCode,
        Debit: Number(line.Debit) || 0,
        Credit: Number(line.Credit) || 0,
        FCDebit: 0,
        FCCredit: 0,
        FCCurrency: "",
        ContraAccount: "",
        LineMemo: line.RemarksTemplate || "",
        BPLID: line.BPLID ? Number(line.BPLID) : 5,
      })),
    };
  };

  

  const onUpdate = async (values: FormValues) => {
    if (!values.Remarks.trim()) {
      toast.error("Remarks/Memo is required.");
      return;
    }

    const dueDateOnly = extractDateOnly(values.DueDate);
    const postingDateOnly = extractDateOnly(values.PostingDate);

    if (!dueDateOnly) {
      toast.error("Due Date is required.");
      return;
    }
    if (postingDateOnly && dueDateOnly < postingDateOnly) {
      toast.error("Due Date cannot be earlier than Posting Date.");
      return;
    }

    try {
      const payload: any = {
        Memo: values.Remarks,
        Reference: values.Ref1,
        Reference2: values.Ref2 || undefined,
        Reference3: values.Ref3 || undefined,
        DueDate: toIsoDateTime(dueDateOnly),
      };

      console.log("UPDATE PAYLOAD >>>", JSON.stringify(payload, null, 2));

      const result = await updateJournalEntry(values.VoucherNo, payload);
      if (result.success) toast.success("Journal Voucher updated successfully!");

      setJournalEntries(await getJournalEntries());
      setIsEditing(false);
    } catch (error: any) {
      console.error("[UI] Update Journal Voucher Error:", error?.response?.data || error);
      toast.error(extractApiErrorMessage(error, "Failed to update Journal Voucher."));
    }
  };

  const onSaveDraft = (values: FormValues) => {
    const draft = createDraftData(values);
    const drafts = getStoredDrafts();
    const existingIndex = drafts.findIndex((d) => d.draftId === draft.draftId);

    if (existingIndex >= 0) drafts[existingIndex] = draft;
    else drafts.push(draft);

    const savedDraftId = draft.draftId || generateDraftId();
    draft.draftId = savedDraftId;
    setStoredDrafts(drafts);
    sessionStorage.setItem(DRAFT_RESUME_ID_KEY, savedDraftId);
    setCurrentDraftId(savedDraftId); // next click updates this draft instead of duplicating it
    setIsDraftWorkflow(true);

    toast.success(existingIndex >= 0 ? "Draft updated successfully." : "Draft added successfully.");
  };

  const onPost = async (values: FormValues) => {
    const validationError = validateForm(values);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      const payload = buildPayload(values);
      console.log("FINAL PAYLOAD >>>", JSON.stringify(payload, null, 2));

      const saveResponse = await saveJournalEntry(payload);
      const postedEntry = saveResponse?.value ?? saveResponse?.data ?? saveResponse ?? {};
      setPostedJournalEntry(postedEntry);

      const newJdtNum =
        saveResponse?.JdtNum ?? saveResponse?.data?.JdtNum ?? saveResponse?.value?.JdtNum ?? null;

      toast.success(
        newJdtNum
          ? `Journal Voucher ${newJdtNum} added successfully!`
          : "Journal Voucher added successfully!"
      );

      const postedDraft = createDraftData(values);
      setPostedJournalEntry({
        ...postedDraft,
        draftId: newJdtNum ? String(newJdtNum) : postedDraft.draftId,
        header: {
          ...postedDraft.header,
          VoucherNo: newJdtNum ? String(newJdtNum) : postedDraft.header.VoucherNo,
        },
      });

      setJournalEntries(await getJournalEntries());

      resetTo();
      setIsAddingHeader(false);
      setIsEditing(false);
      setCurrentDraftId(null);
    } catch (error: any) {
      console.error("[UI] Add Journal Voucher Error:", error?.response?.data || error);
      toast.error(extractApiErrorMessage(error, "Failed to add Journal Voucher."));
    }
  };
  void onPost;

  const startNewHeader = () => {
    setIsAddingHeader(true);
    setIsEditing(false);
    setCurrentDraftId(null);
    resetTo();
    setSearchValue("");
    setSelectedJournalEntry(null);
    toast.info("New Journal Voucher header ready.");
  };

  const handlePrimaryClick = () => {
    if (loadedPostedEntry && !isEditing) {
      setIsEditing(true);
      toast.info("Selected Journal Voucher is now editable.");
      return;
    }
    if (isEditing) {
      void handleSubmit(onUpdate)();
      return;
    }
    if (isAddingHeader) {
      void handleSubmit(onSaveDraft)();
      return;
    }
    startNewHeader();
  };

  const handleCancel = () => {
    setIsAddingHeader(false);
    setIsEditing(false);
    setCurrentDraftId(null);
    resetTo();
    setSearchValue("");
    setSelectedJournalEntry(null);
    setLoadedPostedEntry(null);
    toast.info("Journal Voucher cancelled.");
  };



  const handleBrowseAttachment = () => attachmentFileInputRef.current?.click();

  const handleAttachmentFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newAttachment: Attachment = {
      id: attachments.length ? attachments[attachments.length - 1].id + 1 : 1,
      TargetPath: `C:\\Program Files\\SAP\\SAP Business One\\Attachments\\${file.name}`,
      FileName: file.name,
      AttachmentDate: toAttachmentDateFormat(new Date()),
      FreeText: "",
      CopyToTarget: false,
      file,
    };

    setAttachments((prev) => [...prev, newAttachment]);
    setSelectedAttachmentId(newAttachment.id);
    toast.success(`"${file.name}" attached.`);
    e.target.value = "";
  };

  const handleDisplayAttachment = () => {
    const attachment = attachments.find((a) => a.id === selectedAttachmentId);
    if (!attachment) {
      toast.error("Please select an attachment to display.");
      return;
    }
    if (!attachment.file) {
      toast.error("No file available to display for this attachment.");
      return;
    }
    window.open(URL.createObjectURL(attachment.file), "_blank", "noopener,noreferrer");
  };

  const handleDeleteAttachment = () => {
    if (selectedAttachmentId == null) {
      toast.error("Please select an attachment to delete.");
      return;
    }
    setAttachments((prev) => prev.filter((a) => a.id !== selectedAttachmentId));
    setSelectedAttachmentId(null);
    toast.info("Attachment deleted.");
  };

  const handleAttachmentFieldChange = (id: number, value: string) =>
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, FreeText: value } : a)));

  const handleAttachmentCopyToTargetChange = (id: number, value: boolean) =>
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, CopyToTarget: value } : a)));

  const handleRemoveAttachmentRow = (id: number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setSelectedAttachmentId((prev) => (prev === id ? null : prev));
  };

  

  const handleOpenAccountModal = async (lineIndex: number) => {
    if (!isAddingHeader) return;

    setAccountModalLineIndex(lineIndex);
    setAccountSearch("");
    setSelectedGlAccount(null);
    setIsAccountModalOpen(true);
    setIsLoadingAccounts(true);

    try {
      const accounts = await getChartOfAccounts();
      setGlAccounts(
        accounts.map((account: any) => ({
          code: String(account.Code ?? ""),
          name: String(account.Name ?? ""),
          balance: Number(account.Balance ?? 0),
          category: String(account.Category ?? ""),
          isPostable: account.ActiveAccount === "tYES",
        }))
      );
    } catch (error) {
      console.error("Failed to load Chart of Accounts:", error);
      setGlAccounts([]);
      toast.error("Failed to load G/L Accounts.");
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  const filteredGlAccounts = glAccounts.filter((acc) => {
    const search = accountSearch.toLowerCase();
    const matchesSearch =
      acc.code.toLowerCase().includes(search) ||
      acc.name.toLowerCase().includes(search) ||
      acc.category.toLowerCase().includes(search);
    return matchesSearch && acc.isPostable;
  });

  const handleSelectAccount = (acc: GlAccount) => {
    if (accountModalLineIndex == null) return;

    if (!acc.isPostable) {
      toast.error(
        `"${acc.name}" (${acc.code}) is a title account and cannot be posted to. Please choose a detail account.`
      );
      return;
    }

    setValue(`lines.${accountModalLineIndex}.GLAcctCode`, acc.code, { shouldDirty: true });
    setValue(`lines.${accountModalLineIndex}.GLAcctName`, acc.name, { shouldDirty: true });

    setIsAccountModalOpen(false);
    setAccountModalLineIndex(null);
    setSelectedGlAccount(null);
  };

  

  const filteredJournalEntries = journalEntries.filter((entry) => {
    const search = journalSearch.toLowerCase();
    return [
      entry.JdtNum ?? entry.TransId,
      entry.ReferenceDate,
      entry.DueDate,
      entry.DocDate,
      entry.Memo,
      entry.Reference,
    ].some((v) => String(v ?? "").toLowerCase().includes(search));
  });

  const handleOpenJournalModal = async () => {
    setIsJournalModalOpen(true);
    setIsLoadingEntries(true);

    try {
      const data = await getJournalEntries();
      const postedEntries = getPostedJournalEntries();

      const mergedEntries = [...postedEntries, ...data].filter((entry, index, array) => {
        const currentId = getEntryIdentifier(entry);
        return (
          currentId != null &&
          array.findIndex((item) => getEntryIdentifier(item) === currentId) === index
        );
      });

      setJournalEntries(mergedEntries);
    } catch (error) {
      toast.error("Failed to load Journal Entries.");
    } finally {
      setIsLoadingEntries(false);
    }
  };

  const loadPostedJournalEntry = (entry: any) => {
    if (!entry) return;

    const rawEntry = entry?.value ?? entry?.data ?? entry ?? {};
    const header = rawEntry.header ?? rawEntry.Header ?? rawEntry;
    const h = header && Object.keys(header).length ? header : rawEntry;

    const toYesNo = (value: any) =>
      value === true || value === "tYES" || value === "Y" || value === "yes";

    const nextHeader: HeaderValues = {
      VoucherNo:
        h.JdtNum != null
          ? String(h.JdtNum)
          : h.VoucherNo != null
            ? String(h.VoucherNo)
            : h.DocEntry != null
              ? String(h.DocEntry)
              : h.TransId != null
                ? String(h.TransId)
                : h.Number != null
                  ? String(h.Number)
                  : "",
      Series: h.Series != null ? String(h.Series) : "",
      Number: h.Number != null ? String(h.Number) : "",
      PostingDate: h.ReferenceDate ?? h.PostingDate ?? "",
      DueDate: h.DueDate ?? "",
      DocDate: h.DocDate ?? h.DocumentDate ?? "",
      Remarks: h.Memo ?? h.Remarks ?? "",
      Origin: h.Origin ?? "",
      OriginNo: h.OriginNo ?? "",
      TransNo:
        h.TransNo != null ? String(h.TransNo) : h.TransactionNo != null ? String(h.TransactionNo) : "",
      TemplateType: h.TemplateType ?? "",
      Template: h.Template ?? "",
      Indicator: h.Indicator ?? "",
      Project: h.ProjectCode ?? h.Project ?? h.ProjectName ?? "",
      TransCode: h.TransactionCode ?? h.TransCode ?? "",
      Ref1: h.Reference ?? h.Ref1 ?? "",
      Ref2: h.Reference2 ?? "",
      Ref3: h.Reference3 ?? "",
      RevaluationReportingExchRate: toYesNo(h.RevaluationReportingExchRate),
      Reverse: toYesNo(h.UseAutoStorno) || toYesNo(h.Reverse),
      AdjTransPeriod13: toYesNo(h.AdjustTransaction) || toYesNo(h.AdjTransPeriod13),
      AutomaticTax: toYesNo(h.AutoVAT) || toYesNo(h.AutomaticTax),
      ManageDeferredTax: toYesNo(h.DeferredTax) || toYesNo(h.ManageDeferredTax),
      ManageWTax: toYesNo(h.AutomaticWT) || toYesNo(h.ManageWTax),
    };

    const apiLines =
      rawEntry.JournalEntryLines ??
      rawEntry.Lines ??
      rawEntry.lines ??
      rawEntry.JournalEntryLine ??
      rawEntry.line ??
      [];

    const mappedLines: JournalVoucher[] =
      Array.isArray(apiLines) && apiLines.length > 0
        ? apiLines.map((item: any, index: number) => ({
            ...emptyLine(index + 1),
            GLAcctCode: item.AccountCode ?? item.Account ?? item.GLAcctCode ?? item.GLAccountCode ?? "",
            GLAcctName: item.AccountName ?? item.Name ?? item.ShortName ?? "",
            Debit: item.Debit != null ? String(item.Debit) : "0",
            Credit: item.Credit != null ? String(item.Credit) : "0",
            BPLID:
              item.BPLID != null ? String(item.BPLID) : item.Branch != null ? String(item.Branch) : "",
            RemarksTemplate: item.LineMemo ?? item.RemarksTemplate ?? "",
            TaxGroup: item.TaxGroup ?? "",
            FederalTaxId: item.FederalTaxID ?? item.FederalTaxId ?? "",
            ReceiptNumber: item.Reference1 ?? item.ReceiptNumber ?? "",
            TaxAmount:
              item.TotalTax != null
                ? String(item.TotalTax)
                : item.TaxAmount != null
                  ? String(item.TaxAmount)
                  : "",
            GrossValue: item.GrossValue != null ? String(item.GrossValue) : "",
            BaseAmount:
              item.BaseSum != null
                ? String(item.BaseSum)
                : item.BaseAmount != null
                  ? String(item.BaseAmount)
                  : "",
            PrimaryFormItem:
              item.DocumentLine != null
                ? String(item.DocumentLine)
                : item.PrimaryFormItem != null
                  ? String(item.PrimaryFormItem)
                  : "",
            Departments: item.CostingCode ?? item.Departments ?? "",
            LineOfBusiness: item.CostingCode2 ?? item.LineOfBusiness ?? "",
            Plant: item.CostingCode3 ?? item.Plant ?? "",
            Commercial: item.CostingCode4 ?? item.Commercial ?? "",
            Payment:
              item.PaymentBlock === "tYES" || item.Payment === "Y"
                ? "Y"
                : "N",
          }))
        : [emptyLine(1)];

    resetTo(nextHeader, mappedLines);

    setIsAddingHeader(false);
    setIsEditing(false);
    setCurrentDraftId(null);
    setIsDraftWorkflow(false);
    setLoadedPostedEntry(rawEntry);
    setSelectedJournalEntry(rawEntry);
  };

  const handleSearchVoucher = async () => {
    const jdtNum = searchValue.trim();
    if (!jdtNum) {
      toast.error("Please enter JDT Number.");
      return;
    }

    try {
      setIsSearching(true);

      const exactPostedEntry = getPostedJournalEntries().find(
        (entry) => getEntryIdentifier(entry) === jdtNum
      );

      if (exactPostedEntry) {
        loadPostedJournalEntry(exactPostedEntry);
        toast.success(
          `Journal Voucher ${getEntryIdentifier(exactPostedEntry) ?? jdtNum} loaded successfully.`
        );
        return;
      }

      const response = await getJournalEntryById(jdtNum);
      const entry = response?.value ?? response?.data ?? response;

      if (!entry) {
        toast.error("Journal Voucher not found.");
        return;
      }

      setPostedJournalEntry(entry);
      loadPostedJournalEntry(entry);
      toast.success(`Journal Voucher ${getEntryIdentifier(entry) ?? jdtNum} loaded successfully.`);
    } catch (error) {
      toast.error("Journal Voucher not found.");
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const loadTaxGroups = async () => {
      try {
        setIsLoadingTaxGroups(true);
        const data = await fetchFreightWithCharges();
        setTaxGroups(data);
      } catch (error: any) {
        console.error("Failed to load Tax Groups:", error);
        toast.error(
          error?.response?.data?.message ||
            error?.response?.data?.error ||
            error?.response?.data?.title ||
            error?.message ||
            "Failed to load Tax Groups."
        );
        setTaxGroups([]);
      } finally {
        setIsLoadingTaxGroups(false);
      }
    };

    loadTaxGroups();
  }, []);

  

  const renderCell = (index: number, key: (typeof COLUMNS)[number]["key"], right?: boolean) => {
    const name = `lines.${index}.${key}` as const;
    const cls = `h-7 ${right ? "text-right" : ""}`;

    switch (key) {
      case "GLAcctCode":
        return (
          <div className="flex items-center gap-1">
            <Input
              {...register(name)}
              onDoubleClick={() => handleOpenAccountModal(index)}
              className="h-7"
              disabled={!isAddingHeader}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              disabled={!isAddingHeader}
              onClick={() => handleOpenAccountModal(index)}
              title="Search G/L Account"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        );

      case "GLAcctName":
        return (
          <Input
            {...register(name)}
            onDoubleClick={() => handleOpenAccountModal(index)}
            title="Double-click to search accounts"
            className="h-7 cursor-pointer"
            disabled={!isAddingHeader}
          />
        );

      case "Debit":
      case "Credit":
        return (
          <Input
            {...register(name, { onChange: () => handleAmountChange(index, key) })}
            className={cls}
            disabled={!isAddingHeader}
          />
        );

      case "TaxGroup":
        return (
          <Controller
            control={control}
            name={name}
            render={({ field }) => (
              <Select
                value={field.value as string}
                onValueChange={(value) => {
                  field.onChange(value);
                  recalcTax(index);
                }}
                disabled={!isAddingHeader}
              >
                <SelectTrigger className="h-7 w-full">
                  <SelectValue placeholder="Select Tax Group" />
                </SelectTrigger>
                <SelectContent>
                  {isLoadingTaxGroups ? (
                    <SelectItem value="loading" disabled>
                      Loading...
                    </SelectItem>
                  ) : taxGroups.length === 0 ? (
                    <SelectItem value="no-data" disabled>
                      No Tax Groups Found
                    </SelectItem>
                  ) : (
                    taxGroups.map((taxGroup, i) => (
                      <SelectItem key={taxGroup.Code ?? i} value={String(taxGroup.Code ?? "")}>
                        {taxGroup.Name ?? taxGroup.Description ?? ""}{" "}
                        {taxGroup.Rate != null ? `(${taxGroup.Rate}%)` : ""}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            )}
          />
        );

      default:
        return <Input {...register(name)} className={cls} disabled={!isAddingHeader} />;
    }
  };



  if (showVoucherScreen) {
    return (
      <JournalVoucherScreen
        mode="draft"
        source="entry"
        hasVoucherNo={false}
        disablePostVoucher={true}
        onOk={(selectedDraft: any) => {
          loadDraftIntoForm(selectedDraft as any);
          setShowVoucherScreen(false);
        }}
        onCancel={() => setShowVoucherScreen(false)}
        onAddNewVoucher={() => router.push("/dashboard/Financials/JournalVoucherEntry")}
        onAddExistingVoucher={(selectedDraft: any) => {
          const resumeId =
            selectedDraft?.draftId ??
            selectedDraft?.header?.VoucherNo ??
            selectedDraft?.header?.Number ??
            selectedDraft?.header?.TransNo ??
            selectedDraft?.createdAt;

          if (resumeId) sessionStorage.setItem(DRAFT_RESUME_ID_KEY, String(resumeId));
          setShowVoucherScreen(false);
          router.push("/dashboard/Financials/JournalEntry");
        }}
      />
    );
  }

  return (
    <FinancialDocumentLayout
      title={isDraftWorkflow ? "Journal Voucher Entry" : "Journal Entry"}
      defaultValues={DEFAULT_VALUES}
      reset={reset}
      actions={
        <FinancialRecordActions
          value={searchValue}
          onValueChange={setSearchValue}
          onSearch={handleSearchVoucher}
          onOpenList={handleOpenJournalModal}
          placeholder="Search By Code..."
          isSearching={isSearching}
          searchDisabled={isSearching}
        />
      }
    >
      <div className="bg-white px-6 py-6">
        <div className="relative mt-4">
          <div className="w-200 space-y-4">
            <div className="grid grid-cols-4 gap-0">
              <Field label="Series">
                <Input {...register("Series")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <Field label="Number">
                <Input {...register("Number")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <DateField control={control} name="PostingDate" label="Posting Date" disabled={!canEdit} />
              <DateField control={control} name="DueDate" label="Due Date" disabled={!canEdit} />
            </div>

            <div className="grid grid-cols-4 gap-0">
              <DateField control={control} name="DocDate" label="Doc. Date" disabled={!canEdit} />
              <Field label="Origin">
                <Input {...register("Origin")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <Field label="Origin No.">
                <Input {...register("OriginNo")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <Field label="Trans. No.">
                <Input {...register("TransNo")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
            </div>

            <div className="grid grid-cols-4 gap-0">
              <SelectField
                control={control}
                name="TemplateType"
                label="Template Type"
                placeholder="Select Type"
                disabled={!canEdit}
                options={[
                  { value: "standard", label: "Standard" },
                  { value: "recurring", label: "Recurring" },
                ]}
              />
              <Field label="Template">
                <Input {...register("Template")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <SelectField
                control={control}
                name="Indicator"
                label="Indicator"
                placeholder="Select"
                disabled={!canEdit}
                options={[{ value: "none", label: "None" }]}
              />
              <Field label="Project">
                <Input {...register("Project")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
            </div>

            <div className="grid grid-cols-4 gap-0">
              <SelectField
                control={control}
                name="TransCode"
                label="Trans. Code"
                placeholder="Select"
                disabled={!canEdit}
                options={[{ value: "none", label: "None" }]}
              />
              <Field label="Ref. 1">
                <Input {...register("Ref1")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <Field label="Ref. 2">
                <Input {...register("Ref2")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
              <Field label="Ref. 3">
                <Input {...register("Ref3")} className="h-7 w-32" disabled={!canEdit} />
              </Field>
            </div>
          </div>

          <div className="absolute top-4 right-0 w-80 flex flex-col gap-y-3">
            <CheckField control={control} name="RevaluationReportingExchRate" label="Revaluation Reporting Exch. Rate" disabled={!canEdit} />
            <CheckField control={control} name="Reverse" label="Reverse" disabled={!canEdit} />
            <CheckField control={control} name="AdjTransPeriod13" label="Adj. Trans. (Period 13)" disabled={!canEdit} />
            <div className="pt-4 space-y-2">
              <CheckField control={control} name="AutomaticTax" label="Automatic Tax" disabled={!canEdit} />
              <CheckField control={control} name="ManageDeferredTax" label="Manage Deferred Tax" disabled={!canEdit} readOnly muted />
              <CheckField control={control} name="ManageWTax" label="Manage WTax" disabled={!canEdit} readOnly muted />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 w-64">
          <label className="text-sm">Remarks</label>
          <Input {...register("Remarks")} className="h-7 w-full" disabled={!canEdit} />
        </div>
      </div>

      <Tabs defaultValue="contents" className="mt-4 bg-white px-6 pb-6">
        <TabsList className="h-11 w-[280px] rounded-xl bg-[#1f1f1f] p-1">
          <TabsTrigger
            value="contents"
            className="flex-1 rounded-lg font-semibold camelCase text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none"
          >
            Content
          </TabsTrigger>
          {!isDraftWorkflow && (
            <TabsTrigger
              value="attachments"
              className="flex-1 rounded-lg font-semibold camelCase text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none"
            >
              Attachments
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="contents">
          <div className="rounded-md border bg-white p-4">
            <div className="flex items-center justify-end pb-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLine}
                disabled={!isAddingHeader}
                className="h-8"
              >
                <Plus className="mr-1 h-4 w-4" />
                Add Row
              </Button>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[1600px] border-collapse text-sm">
                <thead>
                <tr className="bg-[#171717] text-left text-white">
                    <th className="w-10 border px-2 py-2 text-center">#</th>
                    {COLUMNS.map((c) => (
                      <th key={c.key} className={`${c.w} border px-2 py-2`}>
                        {c.label}
                      </th>
                    ))}
                    <th className="w-12 border px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, index) => (
                    <tr key={field.id}>
                      <td className="border px-2 py-1 text-center text-muted-foreground">{index + 1}</td>
                      {COLUMNS.map((c) => (
                        <td key={c.key} className="border px-1 py-1">
                          {renderCell(index, c.key, "right" in c ? c.right : false)}
                        </td>
                      ))}
                      <td className="border px-1 py-1 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={!isAddingHeader}
                          onClick={() => removeLine(index)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted font-medium">
                    <td className="border px-2 py-2 text-right" colSpan={3}>
                      Totals
                    </td>
                    <td className="border px-2 py-2 text-right">{totals.debit.toFixed(2)}</td>
                    <td className="border px-2 py-2 text-right">{totals.credit.toFixed(2)}</td>
                    <td className="border px-2 py-2" colSpan={13}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </TabsContent>

        {!isDraftWorkflow && (
          <TabsContent value="attachments">
            <div className="rounded-md border bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#171717] text-left text-xs font-semibold uppercase tracking-wide text-white">
                      <th className="w-10 border-b px-3 py-3 text-center">#</th>
                      <th className="border-b px-3 py-3">Target Path</th>
                      <th className="border-b px-3 py-3">File Name</th>
                      <th className="border-b px-3 py-3">Attachment Date</th>
                      <th className="border-b px-3 py-3">Free Text</th>
                      <th className="border-b px-3 py-3 text-center">Copy to Target</th>
                      <th className="w-10 border-b px-3 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {attachments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <FolderClosed className="h-10 w-10 opacity-30" />
                            <span className="text-xs font-medium uppercase tracking-wide">
                              No Attachments Found
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      attachments.map((attachment, idx) => {
                        const isSelected = selectedAttachmentId === attachment.id;
                        return (
                          <tr
                            key={attachment.id}
                            onClick={() => setSelectedAttachmentId(attachment.id)}
                            className={`cursor-pointer transition-colors hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                          >
                            <td className="border-b px-3 py-2 text-center text-muted-foreground">{idx + 1}</td>
                            <td className="border-b px-3 py-2 text-xs italic text-amber-700">{attachment.TargetPath}</td>
                            <td className="border-b px-3 py-2 text-xs font-semibold text-foreground">{attachment.FileName}</td>
                            <td className="border-b px-3 py-2 text-xs text-muted-foreground">{attachment.AttachmentDate}</td>
                            <td className="border-b px-2 py-1" onClick={(e) => e.stopPropagation()}>
                              <Input
                                value={attachment.FreeText}
                                onChange={(e) => handleAttachmentFieldChange(attachment.id, e.target.value)}
                                placeholder="Add comments..."
                                className="h-7 rounded-none border-0 border-b border-input bg-transparent px-1 focus-visible:ring-0 focus-visible:border-primary placeholder:text-muted-foreground/70"
                              />
                            </td>
                            <td className="border-b px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={attachment.CopyToTarget}
                                onCheckedChange={(v) => handleAttachmentCopyToTargetChange(attachment.id, !!v)}
                                className="opacity-60"
                              />
                            </td>
                            <td className="border-b px-2 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => handleRemoveAttachmentRow(attachment.id)}
                                title="Remove attachment"
                              >
                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <input
                ref={attachmentFileInputRef}
                type="file"
                className="hidden"
                onChange={handleAttachmentFileSelected}
              />

              <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
                <Button type="button" variant="outline" size="sm" onClick={handleBrowseAttachment} className="h-8 rounded-full">
                  <FolderOpen className="mr-1 h-4 w-4 text-amber-500" />
                  Browse
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDisplayAttachment}
                  disabled={selectedAttachmentId == null}
                  className="h-8 rounded-full"
                >
                  <Eye className="mr-1 h-4 w-4 text-blue-500" />
                  Display
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteAttachment}
                  disabled={selectedAttachmentId == null}
                  className="h-8 rounded-full"
                >
                  <Trash2 className="mr-1 h-4 w-4 text-red-500" />
                  Delete
                </Button>
              </div>
            </div>
          </TabsContent>
        )}
      </Tabs>

      <FinancialFooter
        onPrimaryAction={handlePrimaryClick}
        onCancel={handleCancel}
        disabled={isSubmitting}
        primaryLabel={
          isSubmitting ? (
            <>
              <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {isEditing ? "Updating..." : isAddingHeader ? "Saving..." : "Adding..."}
            </>
          ) : isEditing ? (
            "Update"
          ) : isDraftWorkflow ? (
            "Add to Draft"
          ) : (
            "Add"
          )
        }
      />

      
      <Dialog
        open={isJournalModalOpen}
        onOpenChange={(open) => {
          setIsJournalModalOpen(open);
          if (!open) {
            setSelectedJournalEntry(null);
            setJournalSearch("");
          }
        }}
      >
        <DialogContent className="max-w-[850px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Select Journal Voucher</DialogTitle>
          </DialogHeader>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search Journal Voucher..."
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                className="h-9 pl-9"
              />
            </div>
            <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => setJournalSearch("")}>
              <Search className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-4 overflow-hidden rounded-md border">
            <div className="max-h-[400px] overflow-auto">
              {isLoadingEntries ? (
                <div className="flex h-[300px] items-center justify-center">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Loading Journal Entries...
                  </div>
                </div>
              ) : filteredJournalEntries.length === 0 ? (
                <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                  No Journal Entries found.
                </div>
              ) : (
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-[#171717] text-white">
                    <tr>
                      <th className="border-b px-3 py-3 text-left font-medium">Journal No.</th>
                      <th className="border-b px-3 py-3 text-left font-medium">Reference Date</th>
                      <th className="border-b px-3 py-3 text-left font-medium">Due Date</th>
                      <th className="border-b px-3 py-3 text-left font-medium">Memo</th>
                      <th className="border-b px-3 py-3 text-left font-medium">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJournalEntries.map((entry, index) => {
                      const journalNo = entry.JdtNum ?? entry.TransId ?? index;
                      const isSelected = selectedJournalEntry === entry;
                      return (
                        <tr
                          key={journalNo}
                          onClick={() => setSelectedJournalEntry(entry)}
                          className={`cursor-pointer transition-colors hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                        >
                          <td className="border-b px-3 py-2">{journalNo}</td>
                          <td className="border-b px-3 py-2">
                            {entry.ReferenceDate ? toDisplayDate(String(entry.ReferenceDate)) : "-"}
                          </td>
                          <td className="border-b px-3 py-2">
                            {entry.DueDate ? toDisplayDate(String(entry.DueDate)) : "-"}
                          </td>
                          <td className="border-b px-3 py-2">{entry.Memo ?? "-"}</td>
                          <td className="border-b px-3 py-2">{entry.Reference ?? "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSelectedJournalEntry(null);
                setJournalSearch("");
                setIsJournalModalOpen(false);
              }}
            >
              Cancel
            </Button>

            <Button
              type="button"
              disabled={!selectedJournalEntry || isLoadingEntries}
              onClick={async () => {
                if (!selectedJournalEntry) return;

                try {
                  setIsLoadingEntries(true);

                  const journalId =
                    selectedJournalEntry?.JdtNum ??
                    selectedJournalEntry?.TransId ??
                    selectedJournalEntry?.Number;

                  if (!journalId) {
                    toast.error("Journal Voucher not found.");
                    return;
                  }

                  const detail = await getJournalEntryById(journalId);
                  const entry = detail?.data ?? detail?.value ?? detail;

                  loadPostedJournalEntry(entry);

                  setIsJournalModalOpen(false);
                  setSelectedJournalEntry(null);
                  setJournalSearch("");
                  toast.success("Journal Voucher loaded successfully.");
                } catch (error) {
                  toast.error("Failed to load Journal Voucher details.");
                } finally {
                  setIsLoadingEntries(false);
                }
              }}
            >
              Choose Selected
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      
      <Dialog
        open={isAccountModalOpen}
        onOpenChange={(open) => {
          setIsAccountModalOpen(open);
          if (!open) {
            setAccountModalLineIndex(null);
            setAccountSearch("");
            setSelectedGlAccount(null);
          }
        }}
      >
        <DialogContent className="max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Select G/L Account</DialogTitle>
          </DialogHeader>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by code or name..."
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              className="h-9 pl-9"
              autoFocus
            />
          </div>

          <div className="mt-2 overflow-hidden rounded-md border">
            <div className="max-h-[350px] overflow-auto">
              {isLoadingAccounts ? (
                <div className="flex h-[200px] items-center justify-center">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Loading Accounts...
                  </div>
                </div>
              ) : filteredGlAccounts.length === 0 ? (
                <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
                  No G/L Accounts found.
                </div>
              ) : (
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-[#171717] text-white">
                    <tr>
                      <th className="border-b px-3 py-2 text-left font-medium">Code</th>
                      <th className="border-b px-3 py-2 text-left font-medium">Name</th>
                      <th className="border-b px-3 py-2 text-left font-medium">Category</th>
                      <th className="border-b px-3 py-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGlAccounts.map((acc) => {
                      const isSelected = selectedGlAccount?.code === acc.code;
                      return (
                        <tr
                          key={acc.code}
                          onClick={() => setSelectedGlAccount(acc)}
                          onDoubleClick={() => handleSelectAccount(acc)}
                          className={`cursor-pointer transition-colors hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                        >
                          <td className="border-b px-3 py-2">{acc.code}</td>
                          <td className="border-b px-3 py-2">{acc.name}</td>
                          <td className="border-b px-3 py-2">{acc.category}</td>
                          <td className={`border-b px-3 py-2 text-right ${acc.balance < 0 ? "text-destructive" : ""}`}>
                            {acc.balance.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAccountModalOpen(false);
                setAccountModalLineIndex(null);
                setAccountSearch("");
                setSelectedGlAccount(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!selectedGlAccount || isLoadingAccounts}
              onClick={() => selectedGlAccount && handleSelectAccount(selectedGlAccount)}
            >
              Choose Selected
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </FinancialDocumentLayout>
  );
}
