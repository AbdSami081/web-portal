/** Starting columns for a sales document, matching the original header. */
export const UIC_SALES_HEADER_HOME: Record<string, { order: number; alignment: "Left" | "Center" | "Right" }> = {
  CardName: { order: 1, alignment: "Left" },
  BPLid: { order: 2, alignment: "Left" },
  DocStatus: { order: 1, alignment: "Right" },
  DocDate: { order: 2, alignment: "Right" },
  DocDueDate: { order: 3, alignment: "Right" },
  TaxDate: { order: 4, alignment: "Right" },
};

export const UIC_SALES_HEADER_DEFAULT_ORDER: Record<string, number> = {
  CardCode: 0,
  CardName: 10,
  NumAtCard: 12,
  DocCurrency: 14,
  BPLid: 20,
  Series: 25,
  DocStatus: 30,
  DocDate: 40,
  DocDueDate: 50,
  TaxDate: 60,
  SalesPersonCode: 70,
  Comments: 80,
  TotalBeforeDiscount: 90,
  DiscountPercent: 100,
  TotalFreight: 110,
  Rounding: 120,
  TaxTotal: 130,
  TotalDownPayment: 135,
  DocTotal: 140,
  AppliedAmount: 150,
  BalanceDue: 160,
  ReferencedDocument: 900,
};

export const UIC_SALES_HEADER_LABELS: Record<string, string> = {
  CardCode: "Customer",
  CardName: "Name",
  BPLid: "Branch",
  DocStatus: "Status",
  DocDate: "Posting Date",
  DocDueDate: "Due Date",
  TaxDate: "Document Date",
};
