import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { useFormContext } from "react-hook-form";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { usePurchaseDocConfig } from "./PurchaseDocumentLayout";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { sumFooterWTax, sumInvoiceCategoryWTax } from "@/lib/sap/helpers/withholdingTaxEngine";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { DocumentType } from "@/types/master/DocumentType";
import type { FieldCatalogEntry } from "@/types/fieldCatalog.type";

// Field access catalog for this document's footer/totals — folded into the
// header ("H") bucket in @WP_FIELDS_CFG, matching the existing convention.
// Consumed by lib/config/fieldManifest.ts to auto-sync @WP_FIELDS_CFG.
export const PURCHASE_FOOTER_FIELDS: FieldCatalogEntry[] = [
  { key: "TotalBeforeDiscount", title: "Total Before Discount" },
  { key: "DiscountPercent", title: "Discount %" },
  { key: "TotalFreight", title: "Freight" },
  { key: "Rounding", title: "Rounding" },
  { key: "TaxTotal", title: "Tax Total" },
  { key: "DocTotal", title: "Document Total" },
];

export function PurchaseFooter() {
  const { watch, register, setValue } = useFormContext();
  const { triggerFMS } = useFmsContext();
  const config = usePurchaseDocConfig();
  const isPurchaseQuotation = config.type === DocumentType.PurchaseQuotation;
  const salesPersons = useSalesPersonsStore((state) => state.salesPersons);
  const loadSalesPersons = useSalesPersonsStore((state) => state.loadSalesPersons);
  useEffect(() => {
    if (isPurchaseQuotation) void loadSalesPersons();
  }, [isPurchaseQuotation, loadSalesPersons]);
  const {
    DocTotal,
    TaxTotal,
    lines,
    TotalBeforeDiscount,
    freight = 0,
    rounding = 0,
    discountPercent = 0,
    currency,
    setFreight,
    setRounding,
    setDiscountPercent,
    setDiscountSum,
    setTaxTotal,
    setComments,
    TotalFreight = 0,
    discSum = 0,
    fieldAccess,
  } = usePurchaseDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);

  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";

  const { WithholdingTaxPHandle, loaded: approvalSettingsLoaded } = useApprovalSettings();
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const wtaxRows = useWithholdingTaxStore((s) => s.rows);
  const isApplicableWTaxDocType =
    (config.type as number) === DocumentType.APInvoice ||
    (config.type as number) === DocumentType.APCreditMemo ||
    (config.type as number) === DocumentType.APDownPaymentInvoice;
  // Once a document's own WithholdingTaxDataCollection has been hydrated into rows,
  // keep the UI showing them regardless of the BP-liability fetch's timing - a document
  // that already carries saved WTax data should never have it silently hidden.
  const isWTaxUiEnabled =
    isApplicableWTaxDocType &&
    ((approvalSettingsLoaded && WithholdingTaxPHandle === "Y" && bpSubjectToWithholdingTax === "boYES") ||
      wtaxRows.length > 0);
  const wtaxFooterAmount = sumFooterWTax(wtaxRows);
  const wtaxInvoiceAmount = sumInvoiceCategoryWTax(wtaxRows);

  return (
    <>
      <div className={`flex items-center gap-4 mt-10`}>
      </div>

      <div className="grid grid-cols-2 gap-20">
        <div>
          {isPurchaseQuotation && (
            <div className="mb-4 max-w-95 space-y-2">
              <AppLabel htmlFor="SalesPersonCode">Buyer</AppLabel>
              <Select
                value={String(watch("SalesPersonCode") ?? -1)}
                onValueChange={(value) => setValue("SalesPersonCode", Number(value), { shouldDirty: true })}
                disabled={isFooterDisabled}
              >
                <SelectTrigger id="SalesPersonCode" className="h-8 w-full">
                  <SelectValue placeholder="-No Sales Employee-" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="-1">-No Sales Employee-</SelectItem>
                  {salesPersons.map((person) => (
                    <SelectItem key={person.SalesEmployeeCode} value={String(person.SalesEmployeeCode)}>
                      {person.SalesEmployeeName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex items-center gap-1">
            <AppLabel htmlFor="Comments">Remarks</AppLabel>
            <FmsFieldButton field="Comments" />
          </div>
          <Textarea
            id="Comments"
            className="h-24 mt-4 max-w-95"
            {...register("Comments")}
            onChange={(e) => {
              setValue("Comments", e.target.value);
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={docStatus === "bost_Close"}
          />
        </div>

        <div className={`mt-2 space-y-3 bg-slate-100 p-4 rounded-lg text-sm -mt-12`}>
          {hasFieldAccess("TotalBeforeDiscount") && (
          <div className="grid grid-cols-2 gap-2 items-center">
            <AppLabel>Total Before Discount</AppLabel>
            <div className="relative">
              <Input
                className="h-6 text-right bg-slate-200 pr-10"
                value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
                disabled={true}
                readOnly
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("DiscountPercent") && (
          <div className="grid grid-cols-2 gap-2 items-center">
            <AppLabel>{config.isDownPayment ? "DPM" : "Discount"}</AppLabel>
            <div className="flex gap-2 items-center">
              <div className="relative flex-[1.5]">
                <Input
                  data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  className="h-6 text-right pr-6"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                  disabled={isFooterDisabled}
                />
                <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
              </div>
              <div className="relative flex-[2.5]">
                <Input
                  data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
                  type="number"
                  step="any"
                  className="h-6 text-right pr-10"
                  value={
                    config.isDownPayment
                      ? ((Number(TotalBeforeDiscount) * Number(discountPercent)) / 100).toFixed(2)
                      : discSum.toFixed(2)
                  }
                  onChange={(e) => setDiscountSum(Number(e.target.value))}
                  readOnly={config.isDownPayment}
                  disabled={isFooterDisabled || config.isDownPayment}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          </div>
          )}

          {hasFieldAccess("TotalFreight") && (
          <div className="grid grid-cols-2 gap-2 items-center">
            <div className="flex items-center gap-1">
              <AppLabel>Freight</AppLabel>
            </div>
            <div className="relative">
              <Input
                className="h-6 text-right bg-slate-200 pr-10"
                value={formatCurrency(TotalFreight)}
                disabled={true}
                readOnly
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("Rounding") && (
          <div className="grid grid-cols-2 gap-2 items-center">
            <div className="flex items-center gap-2">
              <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled} />
              <AppLabel className="cursor-pointer">Rounding</AppLabel>
            </div>
            <div className="relative">
              <Input
                type="number"
                step="any"
                className="h-6 text-right pr-10"
                value={rounding}
                onChange={(e) => setRounding(Number(e.target.value))}
                disabled={isFooterDisabled}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("TaxTotal") && (
          <div className="grid grid-cols-2 gap-2 items-center">
            <AppLabel>Tax</AppLabel>
            <div className="relative">
              <Input
                className="h-6 text-right bg-slate-200 pr-10"
                value={TaxTotal.toFixed(2)}
                disabled={true}
                readOnly
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("DocTotal") && (
          <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
            <AppLabel className="font-bold text-sm">Total</AppLabel>
            <div className="relative">
              <Input
                className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
                value={DocTotal.toFixed(2)}
                disabled={true}
                readOnly
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
            </div>
          </div>
          )}

          {isWTaxUiEnabled && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel>WTax Amount</AppLabel>
              <div className="relative">
                <Input
                  className="h-6 text-right bg-slate-200 pr-10"
                  value={wtaxFooterAmount.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {isWTaxUiEnabled && (
            <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
              <AppLabel className="font-bold text-sm">Total Payment Due</AppLabel>
              <div className="relative">
                <Input
                  className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
                  value={(Number(DocTotal) - wtaxInvoiceAmount).toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
