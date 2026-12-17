import { getDocumentSerialBatchAllocations } from "@/api+/sap/inventory/inventoryService";

// ─── Copy From (Delivery -> Invoice etc.) batch/serial auto-fill ──────────────
// Client-reported issue (2026-12-14): copying lines from a Delivery that already
// had Batch Numbers selected made the new document ask the user to select Batch
// again. Root cause: the Service Layer GET used for "Copy From" does not reliably
// return DocumentLines[].BatchNumbers/SerialNumbers (same known limitation as
// hydrateLineAllocations.ts, which only runs when re-opening an *already-saved*
// document - the Copy From path never called it).
//
// This file fetches the source document's real Batch/Serial allocations (from
// SAP's IBT1/SRI1 tables, same endpoint hydrateLineAllocations.ts uses) and
// fills them into the merged Copy From lines *before* they are handed to
// loadFromDocument, so the new document opens with Batch/Serial already set.
//
// Partial-quantity copy handling: if only part of a Delivery line's quantity is
// being copied (e.g. 9 of 10 units), the source batch allocation (which sums to
// the original 10) is trimmed down to exactly the copied quantity (9) - taking
// whole batches first and only partially consuming the last one needed - so the
// total batch quantity always matches the line quantity and SAP does not reject
// the post for a batch/quantity mismatch.

/**
 * Fills BatchNumbers/SerialNumbers (and ManBtchNum/ManSerNum) into merged
 * "Copy From" lines, trimmed to each line's actual copied Quantity. Lines that
 * already carry batch/serial data, or whose source document's allocation fetch
 * fails, are returned unchanged - this never removes data a line already has.
 */
export async function hydrateCopyFromBatchAllocations<T extends Record<string, any>>(
  lines: T[],
  sourceDocType: number
): Promise<T[]> {
  const sourceDocEntries = [
    ...new Set(
      lines
        .map((l) => Number(l._sourceDocEntry))
        .filter((n) => !Number.isNaN(n) && n > 0)
    ),
  ];
  if (sourceDocEntries.length === 0) return lines;

  const allocationsByDocEntry = new Map<
    number,
    { batches: { LineNum: number; ItemCode: string; BatchNumber: string; Quantity: number }[]; serials: { LineNum: number; ItemCode: string; SerialNumber?: string; InternalSerialNumber?: string }[] }
  >();

  await Promise.all(
    sourceDocEntries.map(async (docEntry) => {
      try {
        allocationsByDocEntry.set(
          docEntry,
          await getDocumentSerialBatchAllocations(sourceDocType, docEntry)
        );
      } catch {
        // That source document's lines simply keep whatever batch data they already had.
      }
    })
  );

  return lines.map((line) => {
    if (line.BatchNumbers?.length || line.SerialNumbers?.length) return line;

    const docEntry = Number(line._sourceDocEntry);
    const alloc = allocationsByDocEntry.get(docEntry);
    if (!alloc) return line;

    const lineNum = Number(line.LineNum ?? line.BaseLine);
    const copiedQty = Number(line.Quantity) || 0;

    const batchRecs = alloc.batches
      .filter((b) => Number(b.LineNum) === lineNum)
      .map((b) => ({ BatchNumber: String(b.BatchNumber ?? ""), Quantity: Number(b.Quantity ?? 0) }))
      .filter((b) => b.BatchNumber);

    const serialRecs = alloc.serials
      .filter((s) => Number(s.LineNum) === lineNum)
      .map((s) => String(s.SerialNumber ?? s.InternalSerialNumber ?? ""))
      .filter(Boolean)
      .map((num) => ({ InternalSerialNumber: num }));

    const patch: Record<string, any> = {};

    if (batchRecs.length > 0) {
      patch.BatchNumbers = trimBatchesToQuantity(batchRecs, copiedQty);
      patch.ManBtchNum = "Y";
    }
    if (serialRecs.length > 0) {
      // Serials are one-per-unit (no quantity field), so just cap the count to the copied quantity.
      patch.SerialNumbers = serialRecs.slice(0, copiedQty || serialRecs.length);
      patch.ManSerNum = "Y";
    }

    return Object.keys(patch).length > 0 ? { ...line, ...patch } : line;
  });
}

/**
 * Keeps whole batches (in their original order) until `targetQty` is reached,
 * taking only as much as needed from the last batch required. Guarantees the
 * returned list's total Quantity never exceeds `targetQty`.
 */
function trimBatchesToQuantity(
  batches: { BatchNumber: string; Quantity: number }[],
  targetQty: number
): { BatchNumber: string; Quantity: number }[] {
  if (targetQty <= 0) return [];

  const result: { BatchNumber: string; Quantity: number }[] = [];
  let remaining = targetQty;

  for (const b of batches) {
    if (remaining <= 0) break;
    const take = Math.min(b.Quantity, remaining);
    if (take <= 0) continue;
    result.push({ BatchNumber: b.BatchNumber, Quantity: take });
    remaining -= take;
  }

  return result;
}
