"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { postJournalVoucherServiceAdd } from "@/api+/sap/financial/financialService";

export type DraftLine = {
  LineNo?: number;
  GLAcctCode?: string;
  GLAcctName?: string;
  Debit?: string | number;
  Credit?: string | number;
  RemarksTemplate?: string;
  Branch?: string;
  Departments?: string;
  LineOfBusiness?: string;
  Plant?: string;
  Commercial?: string;
  Payment?: string;
};

export type DraftData = {
  draftId?: string;
  source?: "entry" | "voucher";
  status?: string;
  header: {
    VoucherNo?: string;
    PostingDate?: string;
    TransNo?: string;
    Remarks?: string;
    Series?: string;
    Number?: string;
    DueDate?: string;
    DocDate?: string;
    Ref1?: string;
    Ref2?: string;
    Ref3?: string;
    Origin?: string;
    OriginNo?: string;
    TemplateType?: string;
    Template?: string;
    Indicator?: string;
    Project?: string;
    TransCode?: string;
    RevaluationReportingExchRate?: boolean;
    Reverse?: boolean;
    AdjTransPeriod13?: boolean;
    AutomaticTax?: boolean;
    ManageDeferredTax?: boolean;
    ManageWTax?: boolean;
  };
  lines: DraftLine[];
  totals?: { Debit?: number; Credit?: number };
  createdAt?: string;
};

type ScreenFormValues = {
  search: string;
  selectedDraftId: string | null;
};

const displayDate = (value?: string) => {
  if (!value) return "";
  const [year, month, day] = value.split("T")[0].split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
};

const amount = (value?: string | number) => Number(value || 0).toFixed(2);

const getPostingErrorMessage = (error: any) =>
  error?.response?.data?.error?.message?.value ||
  error?.response?.data?.message ||
  (typeof error?.response?.data?.error === "string" ? error.response.data.error : undefined) ||
  error?.message ||
  "Failed to post Journal Voucher.";

const cell = "border px-2 py-2 align-middle";
const headerCell = `${cell} bg-[#171717] py-2 font-medium text-left text-white`;

const JOURNAL_ENTRY_DRAFTS_KEY = "journal-entry-drafts";
const JOURNAL_VOUCHER_ENTRY_DRAFTS_KEY = "journal-voucher-entry-drafts";
const DRAFT_RESUME_ID_KEY = "journal-voucher-resume-id";
const POSTED_JOURNAL_ENTRY_KEY = "journal-voucher-entry-posted";
const POSTED_VOUCHER_SELECTION_KEY = "journal-voucher-selected-posted-id";

const JOURNAL_ENTRY_ROUTE = "/dashboard/Financials/JournalEntry";
const JOURNAL_VOUCHER_ENTRY_ROUTE = "/dashboard/Financials/JournalVoucherEntry";

const normalizeStoredDrafts = (value: unknown): DraftData[] => {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is DraftData => !!item && typeof item === "object")
      .map((item) => ({ ...item, status: item.status || "Posted" }));
  }

  if (value && typeof value === "object") {
    return [{ ...(value as DraftData), status: (value as DraftData).status || "Posted" }];
  }

  return [];
};

const getDraftIdentifier = (draft?: Partial<DraftData> | null) => {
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

const getStoredPostedVouchers = (): DraftData[] => {
  const storageKeys = [
    "postedJournalVoucher",
    "journal-entry-posted",
    "journal-entry-posted-list",
    "posted-journal-vouchers",
  ];

  for (const key of storageKeys) {
    try {
      const stored = localStorage.getItem(key);
      if (!stored) continue;

      const normalized = normalizeStoredDrafts(JSON.parse(stored));
      if (normalized.length > 0) return normalized;
    } catch (error) {
      console.error("[JournalVoucher] Failed to load posted voucher:", error);
    }
  }

  return [];
};

const savePostedVouchersToStorage = (vouchers: DraftData[]) => {
  const json = JSON.stringify(vouchers);

  localStorage.setItem(POSTED_JOURNAL_ENTRY_KEY, json);
  localStorage.setItem("posted-journal-vouchers", json);
  localStorage.setItem("journal-voucher-entry-posted-list", json);
  localStorage.setItem("journal-entry-posted-list", json);

  if (vouchers.length > 0) {
    localStorage.setItem("journal-entry-posted", JSON.stringify(vouchers[0]));
    localStorage.setItem("postedJournalVoucher", JSON.stringify(vouchers[0]));
  }
};

function JournalVoucherScreenContent(props: any) {
  const {
    mode: modeProp,
    hasVoucherNo: hasVoucherNoProp,
    source: sourceProp,
    onOk,
    onCancel,
    onAddNewVoucher,
    onAddExistingVoucher,
    onPostVoucherSuccess,
    disablePostVoucher,
  } = props || {};

  const router = useRouter();
  const searchParams = useSearchParams();

  const hasVoucherNo = hasVoucherNoProp ?? true;
  void hasVoucherNo;
  const source = sourceProp ?? (searchParams.get("source") === "entry" ? "entry" : "voucher");
  const mode = modeProp ?? "draft";
  const isPostedMode = mode === "posted";

  const draftsStorageKey =
    source === "entry" ? JOURNAL_ENTRY_DRAFTS_KEY : JOURNAL_VOUCHER_ENTRY_DRAFTS_KEY;

  
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { isSubmitting: isPosting },
  } = useForm<ScreenFormValues>({
    defaultValues: { search: "", selectedDraftId: null },
  });

  const search = watch("search");
  const selectedDraftId = watch("selectedDraftId");
  const setSelectedDraftId = (id: string | null) => setValue("selectedDraftId", id);

  const [items, setItems] = useState<DraftData[]>([]);

  useEffect(() => {
    const loadItems = () => {
      const selectedPostedVoucherId = sessionStorage.getItem(POSTED_VOUCHER_SELECTION_KEY);

      if (isPostedMode) {
        const postedVouchers = getStoredPostedVouchers();
        setItems(postedVouchers);

        const firstDraftIdentifier = getDraftIdentifier(postedVouchers[postedVouchers.length - 1]);
        setSelectedDraftId(firstDraftIdentifier ? String(firstDraftIdentifier) : null);
        return;
      }

      if (source === "entry" && selectedPostedVoucherId) {
        const matchedVoucher = getStoredPostedVouchers().find(
          (voucher) => String(getDraftIdentifier(voucher) ?? "") === String(selectedPostedVoucherId)
        );

        if (matchedVoucher) {
          setItems([matchedVoucher]);
          setSelectedDraftId(String(getDraftIdentifier(matchedVoucher) ?? selectedPostedVoucherId));
          return;
        }
      }

      const raw = sessionStorage.getItem(draftsStorageKey);

      if (!raw) {
        setItems([]);
        setSelectedDraftId(null);
        return;
      }

      try {
        const parsed = JSON.parse(raw) as DraftData[];
        setItems(parsed);
        setSelectedDraftId(parsed.length > 0 ? parsed[parsed.length - 1].draftId ?? null : null);
      } catch (error) {
        console.error("[JournalVoucher] Failed to load drafts:", error);
        sessionStorage.removeItem(draftsStorageKey);
        setItems([]);
        setSelectedDraftId(null);
      }
    };

    loadItems();

    window.addEventListener("storage", loadItems);
    return () => window.removeEventListener("storage", loadItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftsStorageKey, isPostedMode]);

  const filteredItems = useMemo(() => {
    const query = (search ?? "").trim().toLowerCase();
    if (!query) return items;

    return items.filter((d) =>
      [d.header.VoucherNo, d.header.Number, d.header.Remarks, d.header.TransNo].some((value) =>
        String(value ?? "").toLowerCase().includes(query)
      )
    );
  }, [items, search]);

  const selectedDraft =
    items.find((d) => String(getDraftIdentifier(d) ?? "") === String(selectedDraftId ?? "")) ?? null;
  const totalDebit = selectedDraft?.totals?.Debit ?? 0;
  const totalCredit = selectedDraft?.totals?.Credit ?? 0;

  const getDocumentNumber = (draft: DraftData) =>
    draft.header.VoucherNo || draft.header.Number || draft.header.TransNo || "-";

  const handleOkClick = () => {
    if (!selectedDraft) return;
    if (onOk) {
      onOk(selectedDraft);
      return;
    }
    const resumeId = getDraftIdentifier(selectedDraft);
    if (resumeId) sessionStorage.setItem(DRAFT_RESUME_ID_KEY, String(resumeId));
    router.push(source === "voucher" ? JOURNAL_VOUCHER_ENTRY_ROUTE : JOURNAL_ENTRY_ROUTE);
  };

  const handleCancelClick = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    sessionStorage.removeItem(DRAFT_RESUME_ID_KEY);
    router.push(source === "voucher" ? JOURNAL_VOUCHER_ENTRY_ROUTE : JOURNAL_ENTRY_ROUTE);
  };

  const handleAddNewClick = () => {
    if (onAddNewVoucher) {
      onAddNewVoucher();
      return;
    }
    router.push(JOURNAL_VOUCHER_ENTRY_ROUTE);
  };

  const handleAddExistingClick = () => {
    const resumeId = getDraftIdentifier(selectedDraft);
    if (resumeId) sessionStorage.setItem(DRAFT_RESUME_ID_KEY, String(resumeId));
    if (onAddExistingVoucher) {
      onAddExistingVoucher(selectedDraft);
      return;
    }
    router.push(source === "voucher" ? JOURNAL_VOUCHER_ENTRY_ROUTE : JOURNAL_ENTRY_ROUTE);
  };

  const handlePostSelected = async () => {
    if (!selectedDraft || isPostedMode) return;

    const { header, lines } = selectedDraft;
    if (!header.PostingDate || !header.DueDate || !header.DocDate) {
      toast.error("Please fill Posting Date, Due Date, and Doc Date before posting.");
      return;
    }
    if (header.DueDate < header.PostingDate) {
      toast.error("Due Date cannot be earlier than Posting Date.");
      return;
    }
    if (header.DocDate < header.PostingDate) {
      toast.error("Doc. Date cannot be earlier than Posting Date.");
      return;
    }
    if (!header.Remarks?.trim()) {
      toast.error("Remarks/Memo is required.");
      return;
    }
    if (lines.length < 2 || lines.some((line) => !line.GLAcctCode?.trim())) {
      toast.error("Journal entry needs at least two lines, each with a G/L Account Code.");
      return;
    }
    if (lines.some((line) => Number(line.Debit) > 0 && Number(line.Credit) > 0)) {
      toast.error("A single line cannot have both Debit and Credit values.");
      return;
    }
    if (lines.some((line) => Number(line.Debit) <= 0 && Number(line.Credit) <= 0)) {
      toast.error("Each line must have either Debit or Credit filled.");
      return;
    }
    const debitTotal = lines.reduce((total, line) => total + Number(line.Debit || 0), 0);
    const creditTotal = lines.reduce((total, line) => total + Number(line.Credit || 0), 0);
    if (debitTotal !== creditTotal) {
      toast.error("Total Debit and Total Credit must be equal.");
      return;
    }

    try {
    
      const postingPayload = {
        Memo: selectedDraft.header.Remarks || "",
        Reference: selectedDraft.header.Ref1 || selectedDraft.header.TransNo || "",
        Reference2: selectedDraft.header.Ref2 || undefined,
        Reference3: selectedDraft.header.Ref3 || undefined,
        ReferenceDate: selectedDraft.header.PostingDate
          ? new Date(selectedDraft.header.PostingDate).toISOString()
          : new Date().toISOString(),
        DueDate: selectedDraft.header.DueDate
          ? new Date(selectedDraft.header.DueDate).toISOString()
          : new Date().toISOString(),
        DocDate: selectedDraft.header.DocDate
          ? new Date(selectedDraft.header.DocDate).toISOString()
          : new Date().toISOString(),
        TaxDate: selectedDraft.header.PostingDate
          ? new Date(selectedDraft.header.PostingDate).toISOString()
          : new Date().toISOString(),
        JournalEntryLines: selectedDraft.lines.map((line, index) => ({
          Line_ID: index,
          AccountCode: line.GLAcctCode || "",
          Debit: Number(line.Debit || 0),
          Credit: Number(line.Credit || 0),
          FCDebit: 0,
          FCCredit: 0,
          FCCurrency: "",
          ContraAccount: "",
          LineMemo: line.RemarksTemplate || "",
          BPLID: Number(line.Branch) || 5,
        })),
      };

      
      console.log("JOURNAL VOUCHER POST PAYLOAD >>>", JSON.stringify(postingPayload, null, 2));
      const apiResponse = await postJournalVoucherServiceAdd(postingPayload);

      if (apiResponse?.error || apiResponse?.success === false) {
        throw new Error(apiResponse?.message || "Journal Voucher posting failed from backend.");
      }

      const postedVoucher: DraftData = {
        ...selectedDraft,
        status: "Posted",
        source,
        header: { ...selectedDraft.header },
        lines: selectedDraft.lines.map((line) => ({ ...line })),
        createdAt: selectedDraft.createdAt || new Date().toISOString(),
      };

      const existingPosted = getStoredPostedVouchers();
      savePostedVouchersToStorage([
        postedVoucher,
        ...existingPosted.filter((v) => getDraftIdentifier(v) !== getDraftIdentifier(selectedDraft)),
      ]);

      const remainingDrafts = items.filter(
        (d) => getDraftIdentifier(d) !== getDraftIdentifier(selectedDraft)
      );

      sessionStorage.setItem(
        POSTED_VOUCHER_SELECTION_KEY,
        String(getDraftIdentifier(postedVoucher) ?? "")
      );
      setItems(remainingDrafts);
      sessionStorage.setItem(JOURNAL_ENTRY_DRAFTS_KEY, JSON.stringify(remainingDrafts));
      sessionStorage.setItem(JOURNAL_VOUCHER_ENTRY_DRAFTS_KEY, JSON.stringify(remainingDrafts));

      const nextSelected = getDraftIdentifier(remainingDrafts[remainingDrafts.length - 1]);
      setSelectedDraftId(nextSelected ? String(nextSelected) : null);

      toast.success("Journal Voucher posted successfully.");

      if (onPostVoucherSuccess) onPostVoucherSuccess(postedVoucher);
    } catch (error) {
      console.error("[UI] Post Journal Voucher Error:", error);
      toast.error(getPostingErrorMessage(error));
    }
  };

  return (
    <main className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-sm">
      <header className="flex shrink-0 items-center justify-between border-b bg-muted px-6 py-3">
        <h1 className="text-xl font-semibold">Journal Voucher</h1>
      </header>


      <form
        onSubmit={handleSubmit(handlePostSelected)}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden bg-white px-6 py-6"
      >
        <div className="flex shrink-0 items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <span>Find</span>
            <Input
              {...register("search")}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              className="h-8 w-48"
              aria-label="Find document"
            />
          </label>
        </div>

        <div className="min-h-0 flex-[0_0_42%] overflow-auto rounded-md border bg-white">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className={`${headerCell} w-[30%]`}>Journal Voucher No.</th>
                <th className={`${headerCell} w-[11%]`}>Status</th>
                <th className={`${headerCell} w-[13%]`}>Date</th>
                <th className={`${headerCell} w-[15%]`}>Total (LC)</th>
                <th className={`${headerCell} w-[15%]`}>User</th>
                <th className={headerCell}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    {isPostedMode ? "No posted vouchers found." : "No draft vouchers found."}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const itemIdentifier = getDraftIdentifier(item);
                  const isSelected =
                    itemIdentifier != null && String(itemIdentifier) === String(selectedDraftId ?? "");
                  const itemStatus = item.status || (isPostedMode ? "Posted" : "Open");

                  return (
                    <tr
                      key={String(itemIdentifier ?? item.createdAt ?? Math.random())}
                      onClick={() => setSelectedDraftId(itemIdentifier ? String(itemIdentifier) : null)}
                      className={`cursor-pointer hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                    >
                      <td className={cell}>{getDocumentNumber(item)}</td>
                      <td className={cell}>{itemStatus}</td>
                      <td className={cell}>{displayDate(item.header.PostingDate) || "-"}</td>
                      <td className={`${cell} text-right`}>{amount(item.totals?.Debit)}</td>
                      <td className={cell}>-</td>
                      <td className={cell}>{item.header.Remarks || "-"}</td>
                    </tr>
                  );
                })
              )}
              {Array.from({ length: Math.max(12 - filteredItems.length, 0) }).map((_, index) => (
                <tr key={`summary-empty-${index}`} className="h-8">
                  {Array.from({ length: 6 }).map((__, cellIndex) => (
                    <td key={cellIndex} className={cell} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-h-0 flex-[0_0_42%] overflow-auto rounded-md border bg-white">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className={`${headerCell} w-[15%]`}>Trans. No.</th>
                <th className={`${headerCell} w-[10%]`}>Status</th>
                <th className={`${headerCell} w-[18%]`}>Total (LC)</th>
                <th className={`${headerCell} w-[18%]`}>Total (FC)</th>
                <th className={`${headerCell} w-[30%]`}>Remarks</th>
                <th className={headerCell}>Cost Center Transfer</th>
              </tr>
            </thead>
            <tbody>
              {(selectedDraft?.lines ?? []).map((line, index) => (
                <tr
                  key={`${line.LineNo ?? index}-${line.GLAcctCode ?? "line"}`}
                  className="hover:bg-muted/50"
                >
                  <td className={cell}>{index === 0 ? selectedDraft?.header.TransNo || "-" : ""}</td>
                  <td className={cell}>
                    {index === 0 ? selectedDraft?.status || (isPostedMode ? "Posted" : "Open") : ""}
                  </td>
                  <td className={`${cell} text-right`}>{index === 0 ? amount(totalDebit) : ""}</td>
                  <td className={`${cell} text-right`}>{index === 0 ? amount(totalCredit) : ""}</td>
                  <td className={cell}>{index === 0 ? selectedDraft?.header.Remarks || "-" : ""}</td>
                  <td className={cell}>-</td>
                </tr>
              ))}
              {Array.from({ length: Math.max(8 - (selectedDraft?.lines.length ?? 0), 1) }).map((_, index) => (
                <tr key={`detail-empty-${index}`} className="h-8">
                  {Array.from({ length: 6 }).map((__, cellIndex) => (
                    <td key={cellIndex} className={cell} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="flex shrink-0 items-center justify-between border-t bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handleOkClick}
              disabled={!selectedDraft}
              className="h-9 min-w-[70px] px-5 font-medium"
            >
              OK
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancelClick}
              className="h-9 min-w-[70px] px-5 font-medium"
            >
              Cancel
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={handleAddNewClick}>
              Add Journal Entry To New Voucher
            </Button>
            <Button type="button" onClick={handleAddExistingClick}>
              Add Entry To Existing Voucher
            </Button>
            <Button
              type="submit"
              variant="outline"
              disabled={disablePostVoucher || !selectedDraft || isPosting || isPostedMode}
              className="h-9 px-5 font-medium"
            >
              {isPostedMode ? "Posted" : isPosting ? "Posting..." : "Post Voucher"}
            </Button>
          </div>
        </footer>
      </form>
    </main>
  );
}

export default function JournalVoucherScreen(props: any) {
  return (
    <Suspense fallback={null}>
      <JournalVoucherScreenContent {...props} />
    </Suspense>
  );
}
