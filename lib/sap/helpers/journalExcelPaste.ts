import { costingCodeField } from "@/lib/sap/helpers/distributionHelper";

export interface ParsedJournalRow {
  accountCode: string;
  debit: number;
  credit: number;
  lineMemo: string;
  reference1: string;
  reference2: string;
  remarksTemplate: string;
  costingCodes: Record<string, string>;
}

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const BLANK_VALUES = new Set(["", "-", "--", "n/a", "na", "null"]);

export function parseExcelAmount(raw: string): number {
  const value = (raw ?? "").trim();
  if (BLANK_VALUES.has(value.toLowerCase())) return 0;

  const negative = /^\(.*\)$/.test(value);
  const digits = value.replace(/[^0-9.-]/g, "");
  if (digits === "" || digits === "-" || digits === ".") return 0;

  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -Math.abs(parsed) : parsed;
}

const isBlank = (raw: string) => BLANK_VALUES.has((raw ?? "").trim().toLowerCase());

const looksNumeric = (raw: string) => {
  const value = (raw ?? "").trim();
  if (isBlank(value)) return false;
  return /^[(\s]*[-+]?[\d,\s]*\.?\d+[)\s]*$/.test(value);
};

type ColumnRole =
  | { kind: "accountCode" }
  | { kind: "ignore" }
  | { kind: "debit" }
  | { kind: "credit" }
  | { kind: "lineMemo" }
  | { kind: "reference1" }
  | { kind: "reference2" }
  | { kind: "remarksTemplate" }
  | { kind: "dimension"; dimension: number };

function roleFromHeader(
  header: string,
  dimensionLabels: Record<number, string>
): ColumnRole | null {
  const key = normalize(header);
  if (!key) return null;

  for (const [dimension, label] of Object.entries(dimensionLabels)) {
    if (label && normalize(label) === key) {
      return { kind: "dimension", dimension: Number(dimension) };
    }
  }

  const dimensionMatch = key.match(/^(?:dimension|distributionrule)(\d)?$/);
  if (dimensionMatch) {
    return { kind: "dimension", dimension: Number(dimensionMatch[1] || 1) };
  }

  if (/^(glname|glaccountname|accountname|name)$/.test(key)) return { kind: "ignore" };
  if (/^(glcode|glaccount|glacct|accountcode|account|code)$/.test(key)) return { kind: "accountCode" };
  if (key.startsWith("debit")) return { kind: "debit" };
  if (key.startsWith("credit")) return { kind: "credit" };
  if (/^(remarks|remark|memo|linememo|narration|description)$/.test(key)) return { kind: "lineMemo" };
  if (/^(ref1|reference1)$/.test(key)) return { kind: "reference1" };
  if (/^(ref2|reference2)$/.test(key)) return { kind: "reference2" };
  if (/^(remarkstemplate|remarktemplate|template|predefinedtext|remarkstemp)$/.test(key))
    return { kind: "remarksTemplate" };

  return null;
}

type HeaderRoles = { roles: Map<number, ColumnRole>; unknownHeaders: string[] };

function buildHeaderRoles(
  headerCells: string[],
  dimensionLabels: Record<number, string>
): HeaderRoles | null {
  const roles = new Map<number, ColumnRole>();
  const unknownHeaders: string[] = [];
  let hasAccount = false;
  let hasAmount = false;

  headerCells.forEach((cell, index) => {
    const role = roleFromHeader(cell, dimensionLabels);
    if (!role) {
      if (!isBlank(cell)) unknownHeaders.push(cell.trim());
      return;
    }
    roles.set(index, role);
    if (role.kind === "accountCode") hasAccount = true;
    if (role.kind === "debit" || role.kind === "credit") hasAmount = true;
  });

  return hasAccount && hasAmount ? { roles, unknownHeaders } : null;
}

function buildPositionalRoles(
  firstRow: string[],
  activeDimensions: number[]
): Map<number, ColumnRole> {
  const roles = new Map<number, ColumnRole>();

  const hasNameColumn =
    firstRow.length > 2 && !looksNumeric(firstRow[1] ?? "") && !isBlank(firstRow[1] ?? "");

  let index = 0;
  roles.set(index++, { kind: "accountCode" });
  if (hasNameColumn) roles.set(index++, { kind: "ignore" });
  roles.set(index++, { kind: "debit" });
  roles.set(index++, { kind: "credit" });
  roles.set(index++, { kind: "lineMemo" });
  roles.set(index++, { kind: "reference1" });
  roles.set(index++, { kind: "reference2" });

  for (const dimension of activeDimensions) {
    roles.set(index++, { kind: "dimension", dimension });
  }

  roles.set(index++, { kind: "remarksTemplate" });

  return roles;
}

export interface ParsedJournalPaste {
  rows: ParsedJournalRow[];
  unknownHeaders: string[];
}

export function parseJournalExcelPaste(
  text: string,
  dimensionLabels: Record<number, string>,
  activeDimensions: number[]
): ParsedJournalPaste {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split("\t"));

  if (rows.length === 0) return { rows: [], unknownHeaders: [] };

  const headerRoles = buildHeaderRoles(rows[0], dimensionLabels);
  const dataRows = headerRoles ? rows.slice(1) : rows;
  const unknownHeaders = headerRoles?.unknownHeaders ?? [];
  if (dataRows.length === 0) return { rows: [], unknownHeaders };

  const roles = headerRoles?.roles ?? buildPositionalRoles(dataRows[0], activeDimensions);

  const parsed = dataRows
    .map((cols) => {
      const row: ParsedJournalRow = {
        accountCode: "",
        debit: 0,
        credit: 0,
        lineMemo: "",
        reference1: "",
        reference2: "",
        remarksTemplate: "",
        costingCodes: {},
      };

      roles.forEach((role, index) => {
        const raw = (cols[index] ?? "").trim();
        switch (role.kind) {
          case "accountCode":
            row.accountCode = raw;
            break;
          case "debit":
            row.debit = parseExcelAmount(raw);
            break;
          case "credit":
            row.credit = parseExcelAmount(raw);
            break;
          case "lineMemo":
            row.lineMemo = raw;
            break;
          case "reference1":
            row.reference1 = raw;
            break;
          case "reference2":
            row.reference2 = raw;
            break;
          case "remarksTemplate":
            if (!isBlank(raw)) row.remarksTemplate = raw;
            break;
          case "dimension":
            if (!isBlank(raw)) row.costingCodes[costingCodeField(role.dimension)] = raw;
            break;
        }
      });

      return row;
    })
    .filter((row) => row.accountCode);

  return { rows: parsed, unknownHeaders };
}
