import { costingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { getDistributionRulesCached } from "@/api+/sap/master-data/distribution/distributionService";

const BLANK_VALUES = new Set(["", "-", "--", "n/a", "na", "null"]);

export const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export const isBlankCell = (raw: string) => BLANK_VALUES.has((raw ?? "").trim().toLowerCase());

export function parseExcelAmount(raw: string): number {
  const value = (raw ?? "").trim();
  if (isBlankCell(value)) return 0;

  const negative = /^\(.*\)$/.test(value);
  const digits = value.replace(/[^0-9.-]/g, "");
  if (digits === "" || digits === "-" || digits === ".") return 0;

  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -Math.abs(parsed) : parsed;
}

export function looksNumericCell(raw: string) {
  const value = (raw ?? "").trim();
  if (isBlankCell(value)) return false;
  return /^[(\s]*[-+]?[\d,\s]*\.?\d+[)\s]*$/.test(value);
}

export function dimensionFromHeader(
  header: string,
  dimensionLabels: Record<number, string>
): number | null {
  const key = normalizeHeader(header);
  if (!key) return null;

  for (const [dimension, label] of Object.entries(dimensionLabels)) {
    if (label && normalizeHeader(label) === key) return Number(dimension);
  }

  const match = key.match(/^(?:dimension|distributionrule)(\d)?$/);
  return match ? Number(match[1] || 1) : null;
}

export interface ResolvedDimensionCodes {
  resolved: Record<string, string>[];
  invalid: string[];
}

export async function resolveDimensionCodes(
  pastedPerRow: Record<string, string>[],
  activeDimensions: number[],
  dimensionLabels: Record<number, string>
): Promise<ResolvedDimensionCodes> {
  const usedDimensions = activeDimensions.filter((dimension) =>
    pastedPerRow.some((row) => row[costingCodeField(dimension)])
  );

  const knownByDimension = new Map<number, Map<string, string>>();
  for (const dimension of usedDimensions) {
    try {
      const rules = await getDistributionRulesCached(dimension);
      knownByDimension.set(
        dimension,
        new Map(rules.map((rule) => [rule.Code.trim().toLowerCase(), rule.Code]))
      );
    } catch {
      knownByDimension.delete(dimension);
    }
  }

  const invalid: string[] = [];
  const resolved = pastedPerRow.map((row) => {
    const codes: Record<string, string> = {};

    for (const dimension of activeDimensions) {
      const field = costingCodeField(dimension);
      const pasted = row[field];
      if (!pasted) continue;

      const known = knownByDimension.get(dimension);
      if (!known) {
        codes[field] = pasted;
        continue;
      }

      const match = known.get(pasted.trim().toLowerCase());
      if (match) {
        codes[field] = match;
      } else {
        invalid.push(`${pasted} (${distributionFieldTitle(dimension, false, dimensionLabels[dimension])})`);
      }
    }

    return codes;
  });

  return { resolved, invalid: Array.from(new Set(invalid)) };
}
