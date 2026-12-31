import { costingCodeField } from "@/lib/sap/helpers/distributionHelper";
import {
  dimensionFromHeader,
  isBlankCell,
  looksNumericCell,
  normalizeHeader,
  parseExcelAmount,
} from "@/lib/sap/helpers/excelPasteDimensions";

export interface ParsedItemRow {
  itemCode: string;
  quantity: number;
  price: number;
  discountPercent: number;
  warehouse: string;
  costingCodes: Record<string, string>;
}

type ColumnRole =
  | "itemCode"
  | "ignore"
  | "quantity"
  | "price"
  | "discountPercent"
  | "warehouse";

function roleFromHeader(header: string): ColumnRole | null {
  const key = normalizeHeader(header);
  if (!key) return null;

  if (/^(itemname|itemdescription|description|name)$/.test(key)) return "ignore";
  if (/^(itemcode|item|code|sku)$/.test(key)) return "itemCode";
  if (/^(qty|quantity)$/.test(key)) return "quantity";
  if (/^(price|unitprice|rate)$/.test(key)) return "price";
  if (/^(disc|discount|discpercent|discountpercent)$/.test(key)) return "discountPercent";
  if (/^(whs|warehouse|warehousecode|whscode)$/.test(key)) return "warehouse";

  return null;
}

type Mapping = {
  roles: Map<number, ColumnRole>;
  dimensions: Map<number, number>;
  unknownHeaders: string[];
};

function buildHeaderMapping(
  headerCells: string[],
  dimensionLabels: Record<number, string>
): Mapping | null {
  const roles = new Map<number, ColumnRole>();
  const dimensions = new Map<number, number>();
  const unknownHeaders: string[] = [];
  let hasItem = false;

  headerCells.forEach((cell, index) => {
    const dimension = dimensionFromHeader(cell, dimensionLabels);
    if (dimension !== null) {
      dimensions.set(index, dimension);
      return;
    }
    const role = roleFromHeader(cell);
    if (!role) {
      if (!isBlankCell(cell)) unknownHeaders.push(cell.trim());
      return;
    }
    roles.set(index, role);
    if (role === "itemCode") hasItem = true;
  });

  return hasItem ? { roles, dimensions, unknownHeaders } : null;
}

function buildPositionalMapping(
  firstRow: string[],
  columnOrder: ColumnRole[],
  activeDimensions: number[]
): Mapping {
  const roles = new Map<number, ColumnRole>();
  const dimensions = new Map<number, number>();

  const second = firstRow[1] ?? "";
  const hasNameColumn =
    firstRow.length > 2 && !isBlankCell(second) && !looksNumericCell(second);

  const effectiveOrder: ColumnRole[] = hasNameColumn
    ? [columnOrder[0], "ignore", ...columnOrder.slice(1)]
    : columnOrder;

  effectiveOrder.forEach((role, index) => roles.set(index, role));
  activeDimensions.forEach((dimension, offset) =>
    dimensions.set(effectiveOrder.length + offset, dimension)
  );

  return { roles, dimensions, unknownHeaders: [] };
}

export interface ParsedItemPaste {
  rows: ParsedItemRow[];
  unknownHeaders: string[];
}

export function parseItemExcelPaste(
  text: string,
  dimensionLabels: Record<number, string>,
  activeDimensions: number[],
  columnOrder: ColumnRole[]
): ParsedItemPaste {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split("\t"));

  if (rows.length === 0) return { rows: [], unknownHeaders: [] };

  const headerMapping = buildHeaderMapping(rows[0], dimensionLabels);
  const dataRows = headerMapping ? rows.slice(1) : rows;
  const unknownHeaders = headerMapping?.unknownHeaders ?? [];
  if (dataRows.length === 0) return { rows: [], unknownHeaders };

  const mapping =
    headerMapping ?? buildPositionalMapping(dataRows[0], columnOrder, activeDimensions);

  const parsed = dataRows
    .map((cols) => {
      const row: ParsedItemRow = {
        itemCode: "",
        quantity: 0,
        price: 0,
        discountPercent: 0,
        warehouse: "",
        costingCodes: {},
      };

      mapping.roles.forEach((role, index) => {
        const raw = (cols[index] ?? "").trim();
        switch (role) {
          case "itemCode":
            row.itemCode = raw;
            break;
          case "quantity":
            row.quantity = parseExcelAmount(raw);
            break;
          case "price":
            row.price = parseExcelAmount(raw);
            break;
          case "discountPercent":
            row.discountPercent = parseExcelAmount(raw);
            break;
          case "warehouse":
            row.warehouse = raw;
            break;
        }
      });

      mapping.dimensions.forEach((dimension, index) => {
        const raw = (cols[index] ?? "").trim();
        if (!isBlankCell(raw)) row.costingCodes[costingCodeField(dimension)] = raw;
      });

      if (row.quantity <= 0) row.quantity = 1;

      return row;
    })
    .filter((row) => row.itemCode);

  return { rows: parsed, unknownHeaders };
}
