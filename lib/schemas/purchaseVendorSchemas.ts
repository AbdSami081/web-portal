import { z } from "zod";
import { todayLocal } from "@/lib/date/todayLocal";


const vendorDocBase = z.object({
  CardCode: z.string().optional(),
  CardName: z.string().optional(),
  ContactPersonCode: z.string().optional(),
  discountPercent: z.coerce.number().optional(),
  NumAtCard: z.string().optional(),
  DocDate: z.string().default(todayLocal()),
  DocDueDate: z.string().default(todayLocal()),
  TaxDate: z.string().default(todayLocal()),
  DocStatus: z.string().default("bost_Open"),
  BPL_IDAssignedToInvoice: z.number().optional(),
  Comments: z.string().optional(),
  JournalMemo: z.string().optional(),
  DocNum: z.number().optional(),
  DocEntry: z.number().optional(),
  Series: z.coerce.number().nullish(),
}).loose();

export const purchaseQuotationSchema = vendorDocBase.extend({
  RequiredDate: z.string().optional(),
});
export type PurchaseQuotationFormData = z.infer<typeof purchaseQuotationSchema>;

export const purchaseRequestSchema = vendorDocBase.extend({
  Requester: z.string().optional(),
  RequesterName: z.string().optional(),
  RequesterEmail: z.string().optional(),
  SendNotification: z.string().optional(),
  RequiredDate: z.string().optional(),
  DocumentLines: z.array(z.any()).optional(),
  Freight: z.number().optional(),
  Rounding: z.number().optional(),
  DiscountPercent: z.number().optional(),
  TaxTotal: z.number().optional(),
  TotalBeforeDiscount: z.number().optional(),
  DocTotal: z.number().optional(),
  Comments: z.string().optional(),
  OwnerCode: z.number().optional(),
});
export type PurchaseRequestFormData = z.infer<typeof purchaseRequestSchema>;

export const purchaseOrderSchema = vendorDocBase;
export type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>;

export const goodsReceiptPOSchema = vendorDocBase;
export type GoodsReceiptPOFormData = z.infer<typeof goodsReceiptPOSchema>;

export const apInvoiceSchema = vendorDocBase;
export type APInvoiceFormData = z.infer<typeof apInvoiceSchema>;

export const apCreditMemoSchema = vendorDocBase;
export type APCreditMemoFormData = z.infer<typeof apInvoiceSchema>;

export const GoodsReturnSchema = vendorDocBase;
export type GoodsReturnFormData = z.infer<typeof GoodsReturnSchema>;

export const GoodsReturnRequestSchema = vendorDocBase;
export type GoodsReturnRequestFormData = z.infer<typeof GoodsReturnRequestSchema>;

export const APDownPaymentInvoiceSchema = vendorDocBase;
export type APDownPaymentInoviceFormData = z.infer<typeof APDownPaymentInvoiceSchema>;

export const APDownPaymentRequestSchema = vendorDocBase;
export type APDownPaymentRequestFormData = z.infer<typeof APDownPaymentRequestSchema>;
