import * as XLSX from "xlsx";

const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const HEADER_FILL = "FF1C2E4A";
const HEADER_FONT = "FFFFFFFF";
const DEFAULT_DATE_FORMAT = "dd/mm/yyyy";

const MIN_WIDTH = 10;
const MAX_WIDTH = 60;
const WIDTH_PADDING = 3;

const SHEET_NAME_INVALID = /[[\]:*?/\\]/g;

const safeSheetName = (name: string, index: number): string => {
  const cleaned = (name || `Sheet${index + 1}`).replace(SHEET_NAME_INVALID, " ").trim();
  return (cleaned || `Sheet${index + 1}`).slice(0, 31);
};

const valueLength = (value: unknown): number => {
  if (value === null || value === undefined) return 0;
  if (value instanceof Date) return 10;
  return String(value)
    .split("\n")
    .reduce((longest, line) => Math.max(longest, line.length), 0);
};

export const formatReportWorkbook = async (blob: Blob): Promise<Blob> => {
  const ExcelJS = (await import("exceljs")).default;

  const source = XLSX.read(await blob.arrayBuffer(), {
    type: "array",
    cellDates: true,
    cellNF: true,
  });

  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

  source.SheetNames.forEach((name, index) => {
    const sourceSheet = source.Sheets[name];
    if (!sourceSheet || !sourceSheet["!ref"]) return;

    const range = XLSX.utils.decode_range(sourceSheet["!ref"]);
    const merges: any[] = sourceSheet["!merges"] || [];

    // A title merged across several columns would otherwise stretch its first
    // column to the width of the whole title, so those cells are measured out.
    const spansColumns = (rowIndex: number, colIndex: number) =>
      merges.some(
        (m) =>
          m.e.c > m.s.c &&
          rowIndex >= m.s.r &&
          rowIndex <= m.e.r &&
          colIndex >= m.s.c &&
          colIndex <= m.e.c
      );

    const sheet = workbook.addWorksheet(safeSheetName(name, index));
    const widths: number[] = [];
    const filledPerRow: number[] = [];

    for (let r = range.s.r; r <= range.e.r; r += 1) {
      for (let c = range.s.c; c <= range.e.c; c += 1) {
        const sourceCell = sourceSheet[XLSX.utils.encode_cell({ r, c })];
        if (!sourceCell || sourceCell.v === undefined || sourceCell.v === null) continue;

        const target = sheet.getCell(r + 1, c + 1);
        target.value = sourceCell.v;

        if (typeof sourceCell.z === "string" && sourceCell.z) {
          target.numFmt = sourceCell.z;
        } else if (sourceCell.v instanceof Date) {
          target.numFmt = DEFAULT_DATE_FORMAT;
        }

        if (String(sourceCell.v).trim() !== "") {
          filledPerRow[r] = (filledPerRow[r] ?? 0) + 1;
        }
        if (!spansColumns(r, c)) {
          widths[c] = Math.max(widths[c] ?? 0, valueLength(sourceCell.v));
        }
      }
    }

    merges.forEach((m) => {
      try {
        sheet.mergeCells(m.s.r + 1, m.s.c + 1, m.e.r + 1, m.e.c + 1);
      } catch {
        // overlapping or already-merged range - leave those cells unmerged
      }
    });

    for (let c = range.s.c; c <= range.e.c; c += 1) {
      sheet.getColumn(c + 1).width = Math.min(
        Math.max((widths[c] ?? 0) + WIDTH_PADDING, MIN_WIDTH),
        MAX_WIDTH
      );
    }

    const headerIndex = filledPerRow.findIndex((count) => (count ?? 0) >= 2);
    if (headerIndex < 0) return;

    const headerRow = sheet.getRow(headerIndex + 1);
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const cell = headerRow.getCell(c + 1);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: HEADER_FILL },
      };
      cell.font = { bold: true, color: { argb: HEADER_FONT } };
      cell.alignment = { vertical: "middle", wrapText: true };
    }

    sheet.views = [{ state: "frozen", xSplit: 0, ySplit: headerIndex + 1 }];
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_CONTENT_TYPE });
};
