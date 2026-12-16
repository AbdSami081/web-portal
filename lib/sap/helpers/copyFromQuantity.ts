// The source line's own OpenAmount/RemainingOpenQuantity describe how much of
// THAT document is still open - they say nothing about the new target
// document being built from it, which hasn't been saved yet and has no open
// tracking of its own until SAP returns it. Carrying them over verbatim made
// a freshly copied line show the source's stale open amount/qty instead of
// its own (full, until invoiced/received) value.
const OPEN_TRACKING_FIELDS = [
  "OpenAmount",
  "OpenAmountFC",
  "OpenAmountSC",
  "RemainingOpenQuantity",
  "RemainingOpenInventoryQuantity",
  "BaseOpenQuantity",
  "OpenQuantity",
  "OpenQty",
] as const;

function stripOpenTrackingFields<T extends Record<string, any>>(line: T): T {
  const next = { ...line };
  for (const key of OPEN_TRACKING_FIELDS) {
    if (key in next) delete next[key];
  }
  return next;
}

export function openLinesForCopyFrom<T extends Record<string, any>>(
  lines: T[] | null | undefined,
  isService = false
): T[] {
  return (lines || [])
    .filter((line) => {
      if (!line) return false;
      if (line.LineStatus === "bost_Close" || line.IsClosed === "tYES") return false;

      if (isService) {
        const openAmount = line.OpenAmount;
        if (openAmount !== undefined && openAmount !== null && openAmount !== "") {
          const openAmountNum = Number(openAmount);
          if (!isNaN(openAmountNum) && openAmountNum <= 0) return false;
        }
        return true;
      }

      const remaining = line.RemainingOpenQuantity ?? line.OpenQuantity ?? line.OpenQty ?? line.RemainingOpenInventoryQuantity;
      if (remaining !== undefined && remaining !== null && remaining !== "") {
        const remainingNum = Number(remaining);
        if (!isNaN(remainingNum) && remainingNum <= 0) return false;
      }
      return true;
    })
    .map((line) => {
      if (isService) {
        const openAmount = line.OpenAmount;
        if (openAmount === undefined || openAmount === null || openAmount === "") return line;

        const openAmountNum = Number(openAmount);
        const originalLineTotal = Number(line.LineTotal ?? 0);
        if (isNaN(openAmountNum) || openAmountNum <= 0) return line;
        if (openAmountNum >= originalLineTotal) return line;

        // OpenAmount is SAP's own remaining-to-invoice balance for this line,
        // already net of whatever was drawn into other documents - it becomes
        // the new document's full line amount as-is, same as how the item
        // branch below carries RemainingOpenQuantity into the new Quantity.
        return {
          ...line,
          LineTotal: openAmountNum,
        };
      }

      const remaining = line.RemainingOpenQuantity ?? line.OpenQuantity ?? line.OpenQty ?? line.RemainingOpenInventoryQuantity;
      if (remaining === undefined || remaining === null || remaining === "") return line;

      const remainingNum = Number(remaining);
      const originalQty = Number(line.Quantity ?? 0);
      if (isNaN(remainingNum) || remainingNum <= 0) return line;
      if (remainingNum >= originalQty) return line;

      const qty = remainingNum;
      const price = Number(line.Price ?? line.UnitPrice ?? line.ItemCost ?? 0);
      const discount = Number(line.DiscountPercent ?? 0);
      const taxRate = Number(line.TaxRate ?? line.TaxPercentagePerRow ?? line.VatPrcnt ?? 0);

      const lineSubtotal = qty * price;
      const discountAmount = (lineSubtotal * discount) / 100;
      const calculatedTax = (lineSubtotal - discountAmount) * (taxRate / 100);

      return {
        ...line,
        Quantity: remainingNum,
        LineTotal: lineSubtotal - discountAmount + calculatedTax,
        TaxAmount: calculatedTax,
      };
    })
    .map(stripOpenTrackingFields);
}
