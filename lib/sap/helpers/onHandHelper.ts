import { fetchItemsByCodes } from "./itemCacheHelper";

interface LineWithItemCode {
  ItemCode?: string;
  WarehouseCode?: string;
}

// SAP's document GET response never carries current warehouse stock on a line - "On
// Hand"/"Qty In Whs" is a live Item Master lookup the UI does itself whenever an item is
// freshly added via the item picker. Reloading an existing document never re-ran that
// lookup, so the column silently showed 0/blank for every line of every loaded document
// across Sales, Purchase, Inventory and Production. This re-runs it after load.
// getItemCode/getWarehouseCode default to line.ItemCode/line.WarehouseCode - pass them
// explicitly for line shapes that use different fields (Inventory's WhsCode/FromWhsCode,
// Production's ItemNo/Warehouse).
export async function hydrateLineOnHand<T extends LineWithItemCode>(
  lines: T[],
  onPatch: (patch: Map<number, { OnHand: number; QtyInWhs: any[] }>) => void,
  getWarehouseCode: (line: T) => string | undefined = (line) => line.WarehouseCode,
  getItemCode: (line: T) => string | undefined = (line) => line.ItemCode
): Promise<void> {
  const itemCodes = lines.map(getItemCode).filter(Boolean) as string[];
  if (itemCodes.length === 0) return;

  const itemsByCode = await fetchItemsByCodes(itemCodes);
  const patch = new Map<number, { OnHand: number; QtyInWhs: any[] }>();

  lines.forEach((line, index) => {
    const itemCode = getItemCode(line);
    if (!itemCode) return;
    const item = itemsByCode.get(itemCode);
    if (!item) return;

    const qtyInWhs = item.QtyInWhs || [];
    const warehouseCode = getWarehouseCode(line);
    const whRecord = qtyInWhs.find(
      (w: any) => (w.WarehouseCode || w.warehouseCode) === warehouseCode
    );
    const onHand = whRecord ? whRecord.Qty ?? whRecord.qty ?? 0 : 0;
    patch.set(index, { OnHand: onHand, QtyInWhs: qtyInWhs });
  });

  if (patch.size > 0) onPatch(patch);
}
