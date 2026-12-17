import { create } from "zustand";
import {
  WithholdingTaxCodeDefinition,
  WithholdingTaxDataLine,
  WithholdingTaxRow,
} from "@/types/withholdingTax.type";
import {
  applyRounding,
  calculateRowAmounts,
  computeBaseAmount,
  resolveEffectiveRate,
} from "@/lib/sap/helpers/withholdingTaxEngine";

export interface WTaxLiableLine {
  WTLiable?: boolean;
  LineTotal?: number;
  Quantity?: number;
  Price?: number;
  TaxAmount?: number;
}

interface WithholdingTaxStore {
  bpSubjectToWithholdingTax?: string;
  bpAllowedWTCodes: string[];
  bpAccrualCriteria?: string;
  rows: WithholdingTaxRow[];
  codeDefinitions: Record<string, WithholdingTaxCodeDefinition>;

  setBpInfo: (subjectToWithholdingTax?: string, allowedCodes?: string[], accrualCriteria?: string) => void;
  addRow: (
    code: WithholdingTaxCodeDefinition,
    postingDate: string,
    lines: WTaxLiableLine[],
    documentCurrency?: string
  ) => string | null; // returns an error message, or null on success
  updateTaxableAmount: (index: number, value: number) => void;
  updateWTAmount: (index: number, value: number) => void;
  updateAccount: (index: number, account: string, accountName?: string) => void;
  removeRow: (index: number) => void;
  clearRows: () => void;
  recalculateForPostingDateChange: (postingDate: string) => void;
  recalculateForBaseAmount: (lines: WTaxLiableLine[]) => void;
  hydrateFromSaved: (
    saved: WithholdingTaxDataLine[],
    codeDefinitionsByCode: Record<string, WithholdingTaxCodeDefinition>,
    postingDate: string,
    lines: WTaxLiableLine[],
    documentCurrency?: string
  ) => void;
  reset: () => void;
}

const initialState = {
  bpSubjectToWithholdingTax: undefined as string | undefined,
  bpAllowedWTCodes: [] as string[],
  bpAccrualCriteria: undefined as string | undefined,
  rows: [] as WithholdingTaxRow[],
  codeDefinitions: {} as Record<string, WithholdingTaxCodeDefinition>,
};

export const useWithholdingTaxStore = create<WithholdingTaxStore>((set, get) => ({
  ...initialState,

  setBpInfo: (subjectToWithholdingTax, allowedCodes, accrualCriteria) =>
    set({
      bpSubjectToWithholdingTax: subjectToWithholdingTax,
      bpAllowedWTCodes: allowedCodes || [],
      bpAccrualCriteria: accrualCriteria,
    }),

  addRow: (code, postingDate, lines, documentCurrency) => {
    const { rows } = get();
    if (rows.some((r) => r.WTCode === code.WTCode)) {
      return `Withholding Tax code "${code.WTCode}" is already applied to this document.`;
    }

    const resolved = resolveEffectiveRate(code, postingDate);
    if (!resolved) {
      return `Withholding Tax code "${code.WTCode}" has no effective rate for the document's posting date.`;
    }

    const baseAmount = computeBaseAmount(lines, code.BaseType);
    const base: WithholdingTaxRow = {
      WTCode: code.WTCode,
      WTName: code.WTName,
      Rate: resolved.rate,
      EffectDate: resolved.effectDate,
      BaseAmount: baseAmount,
      TaxablePercent: 100,
      TaxableAmount: 0,
      WTAmount: 0,
      Category: code.Category,
      BaseType: code.BaseType,
      Criteria: get().bpAccrualCriteria,
      Rounding: code.RoundingType,
      Account: code.Account,
      Currency: code.Currency || documentCurrency,
      invalidForPostingDate: false,
      taxableAmountManuallyEdited: false,
    };
    const { TaxableAmount, WTAmount } = calculateRowAmounts(base, baseAmount);

    set({
      rows: [...rows, { ...base, TaxableAmount, WTAmount }],
      codeDefinitions: { ...get().codeDefinitions, [code.WTCode]: code },
    });
    return null;
  },

  updateTaxableAmount: (index, value) => {
    const rows = [...get().rows];
    const row = rows[index];
    if (!row) return;
    const wtAmount = applyRounding((value * row.Rate) / 100, row.Rounding, row.Currency);
    rows[index] = {
      ...row,
      TaxableAmount: value,
      WTAmount: wtAmount,
      taxableAmountManuallyEdited: true,
      wtAmountManuallyEdited: false,
    };
    set({ rows });
  },

  updateWTAmount: (index, value) => {
    const rows = [...get().rows];
    const row = rows[index];
    if (!row) return;
    rows[index] = {
      ...row,
      WTAmount: value,
      wtAmountManuallyEdited: true,
    };
    set({ rows });
  },

  updateAccount: (index, account, accountName) => {
    const rows = [...get().rows];
    const row = rows[index];
    if (!row) return;
    rows[index] = { ...row, Account: account, AccountName: accountName };
    set({ rows });
  },

  removeRow: (index) => {
    set({ rows: get().rows.filter((_, i) => i !== index) });
  },

  clearRows: () => set({ rows: [] }),

  recalculateForPostingDateChange: (postingDate) => {
    const { rows, codeDefinitions } = get();
    const updated = rows.map((row) => {
      const codeDef = codeDefinitions[row.WTCode];
      const resolved = resolveEffectiveRate(codeDef, postingDate);
      if (!resolved) {
        return { ...row, invalidForPostingDate: true };
      }
      const wtAmount = row.wtAmountManuallyEdited
        ? row.WTAmount
        : applyRounding((row.TaxableAmount * resolved.rate) / 100, row.Rounding, row.Currency);
      return {
        ...row,
        Rate: resolved.rate,
        EffectDate: resolved.effectDate,
        WTAmount: wtAmount,
        invalidForPostingDate: false,
      };
    });
    set({ rows: updated });
  },

  recalculateForBaseAmount: (lines) => {
    const rows = get().rows.map((row) => {
      const baseAmount = computeBaseAmount(lines, row.BaseType);
      if (row.taxableAmountManuallyEdited && row.wtAmountManuallyEdited) {
        return { ...row, BaseAmount: baseAmount };
      }
      const { TaxableAmount, WTAmount } = calculateRowAmounts(row, baseAmount);
      return {
        ...row,
        BaseAmount: baseAmount,
        TaxableAmount: row.taxableAmountManuallyEdited ? row.TaxableAmount : TaxableAmount,
        WTAmount: row.wtAmountManuallyEdited ? row.WTAmount : WTAmount,
      };
    });
    set({ rows });
  },

  hydrateFromSaved: (saved, codeDefinitionsByCode, postingDate, lines, documentCurrency) => {
    const rows: WithholdingTaxRow[] = saved.map((line) => {
      const codeDef = codeDefinitionsByCode[line.WTCode];
      const resolved = resolveEffectiveRate(codeDef, postingDate);
      // "wtcbt_Net" (not the plain word "Net") - computeBaseAmount compares the raw
      // SAP enum value; falls back to Net when the code definition wasn't found.
      const baseAmount = computeBaseAmount(lines, codeDef?.BaseType || "wtcbt_Net");
      return {
        WTCode: line.WTCode,
        WTName: codeDef?.WTName || line.WTCode,
        Rate: resolved?.rate ?? 0,
        EffectDate: resolved?.effectDate ?? null,
        BaseAmount: baseAmount,
        TaxablePercent: 100,
        TaxableAmount: line.TaxableAmount,
        WTAmount: line.WTAmount,
        Category: codeDef?.Category || "",
        BaseType: codeDef?.BaseType || "",
        Criteria: get().bpAccrualCriteria,
        Rounding: codeDef?.RoundingType || "",
        Account: codeDef?.Account || "",
        Currency: codeDef?.Currency || documentCurrency,
        invalidForPostingDate: !resolved,
        taxableAmountManuallyEdited: true,
      };
    });
    set({ rows, codeDefinitions: { ...get().codeDefinitions, ...codeDefinitionsByCode } });
  },

  reset: () => set({ ...initialState }),
}));
