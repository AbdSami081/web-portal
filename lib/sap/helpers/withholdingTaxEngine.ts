import {
  WithholdingTaxCodeDefinition,
  WithholdingTaxRow,
} from "@/types/withholdingTax.type";

export interface ResolvedRate {
  rate: number;
  effectDate: string;
}

const WTAX_CATEGORY_PAYMENT = "wtcc_Payment";
const WTAX_BASE_TYPE_NET = "wtcbt_Net";
const WTAX_ROUNDING_TRUNCATED_AU = "rt_TruncatedAU";
const WTAX_ROUNDING_NONE = "rt_NoRounding";

export function isPaymentCategory(category: string | undefined): boolean {
  return category === WTAX_CATEGORY_PAYMENT;
}

export function isNetBaseType(baseType: string | undefined): boolean {
  return baseType === WTAX_BASE_TYPE_NET;
}

export function formatWTaxCategory(category: string | undefined): string {
  return isPaymentCategory(category) ? "Payment" : "Invoice";
}

export function formatWTaxBaseType(baseType: string | undefined): string {
  return isNetBaseType(baseType) ? "Net" : "Gross";
}

export function formatWTaxCriteria(accrualCriteria: string | undefined): string {
  return accrualCriteria === "tYES" ? "Accrual" : "Cash";
}

export function formatWTaxRounding(roundingType: string | undefined): string {
  if (roundingType === WTAX_ROUNDING_TRUNCATED_AU) return "Truncated AU";
  if (roundingType === WTAX_ROUNDING_NONE) return "No Rounding";
  return "Commercial Values";
}

export function resolveEffectiveRate(
  code: WithholdingTaxCodeDefinition | null | undefined,
  postingDate: string | null | undefined
): ResolvedRate | null {
  if (!code || !postingDate) return null;
  const lines = code.WithholdingTaxCodes_Lines || [];
  if (lines.length === 0) return null;

  const postingTime = new Date(postingDate).getTime();
  if (Number.isNaN(postingTime)) return null;

  let best: WithholdingTaxCodeDefinition["WithholdingTaxCodes_Lines"][number] | null = null;

  for (const line of lines) {
    const effectiveTime = new Date(line.Effectivefrom).getTime();
    if (Number.isNaN(effectiveTime) || effectiveTime > postingTime) continue;

    if (
      !best ||
      effectiveTime > new Date(best.Effectivefrom).getTime() ||
      (effectiveTime === new Date(best.Effectivefrom).getTime() &&
        line.LineNum > best.LineNum)
    ) {
      best = line;
    }
  }

  if (!best) return null;
  return { rate: Number(best.Rate) || 0, effectDate: best.Effectivefrom };
}

export function computeBaseAmount(
  lines: Array<{
    WTLiable?: boolean;
    LineTotal?: number;
    Quantity?: number;
    Price?: number;
    TaxAmount?: number;
  }>,
  baseType: string
): number {
  const liableLines = lines.filter((l) => l.WTLiable !== false);

  return liableLines.reduce((sum, l) => {
    const gross =
      l.LineTotal !== undefined && l.LineTotal !== null
        ? Number(l.LineTotal)
        : (Number(l.Quantity) || 0) * (Number(l.Price) || 0) + (Number(l.TaxAmount) || 0);

    const amount = isNetBaseType(baseType) ? gross - (Number(l.TaxAmount) || 0) : gross;
    return sum + amount;
  }, 0);
}

const WTAX_WHOLE_UNIT_CURRENCIES = new Set(["PKR"]);

export function applyRounding(value: number, roundingType: string | undefined, currency?: string): number {
  if (roundingType === WTAX_ROUNDING_NONE) return value;
  if (roundingType === WTAX_ROUNDING_TRUNCATED_AU) return Math.trunc(value * 100) / 100;
  if (currency && WTAX_WHOLE_UNIT_CURRENCIES.has(currency.toUpperCase())) return Math.round(value);
  return Math.round(value * 100) / 100;
}

export function calculateRowAmounts(
  row: Pick<WithholdingTaxRow, "TaxablePercent" | "Rate" | "Rounding" | "Currency">,
  baseAmount: number
): { TaxableAmount: number; WTAmount: number } {
  const rawTaxableAmount = (baseAmount * (Number(row.TaxablePercent) || 0)) / 100;
  const taxableAmount = Math.round(rawTaxableAmount * 100) / 100;
  const wtAmount = applyRounding(
    (taxableAmount * (Number(row.Rate) || 0)) / 100,
    row.Rounding,
    row.Currency
  );
  return { TaxableAmount: taxableAmount, WTAmount: wtAmount };
}

export function sumFooterWTax(rows: WithholdingTaxRow[]): number {
  return rows.reduce((sum, r) => sum + (Number(r.WTAmount) || 0), 0);
}

export function sumInvoiceCategoryWTax(rows: WithholdingTaxRow[]): number {
  return rows
    .filter((r) => !isPaymentCategory(r.Category))
    .reduce((sum, r) => sum + (Number(r.WTAmount) || 0), 0);
}

export function validateWithholdingTax(
  rows: WithholdingTaxRow[],
  baseAmount: number
): string | null {
  if (rows.length === 0) return null;

  const codes = rows.map((r) => r.WTCode);
  const duplicate = codes.find((c, i) => codes.indexOf(c) !== i);
  if (duplicate) {
    return `Withholding Tax code "${duplicate}" is applied more than once.`;
  }

  const invalidRow = rows.find((r) => r.invalidForPostingDate);
  if (invalidRow) {
    return `Withholding Tax code "${invalidRow.WTCode}" has no effective rate for the document's posting date.`;
  }

  const totalTaxable = rows.reduce(
    (sum, r) => sum + (Number(r.TaxableAmount) || 0),
    0
  );
  if (totalTaxable > baseAmount + 0.01) {
    return "The total Taxable Amount of the Withholding Tax Table cannot exceed the document's Base Amount.";
  }

  return null;
}
