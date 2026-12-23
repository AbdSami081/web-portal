import { AppLabel } from "@/components/Custom/AppLabel";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useFmsContext } from "@/hooks/useFMS";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { useFormContext } from "react-hook-form";
import { usePurchaseDocConfig } from "./PurchaseDocumentLayout";

export function PurchaseFooter() {
  const { watch, register, setValue } = useFormContext();
  const { triggerFMS } = useFmsContext();
  const config = usePurchaseDocConfig();
  const {
    DocTotal,
    TaxTotal,
    TotalBeforeDiscount,
    rounding = 0,
    discountPercent = 0,
    currency,
    setRounding,
    setDiscountPercent,
    setDiscountSum,
    setComments,
    TotalFreight = 0,
    discSum = 0,
    fieldAccess,
  } = usePurchaseDocument();

  const hasFieldAccess = (field: string) => fieldAccess.includes(field);
  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";
  const commentsField = register("Comments");
  const commentsValue = watch("Comments") || "";
  const commentsLength = typeof commentsValue === "string" ? commentsValue.length : 0;

  return (
    <>
      <div className="mt-6 flex items-center gap-4" />

      <div className="grid grid-cols-2 gap-20">
        <div>
          <div className="flex items-center gap-1">
            <AppLabel
              htmlFor="Comments"
              className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700"
            >
              Remarks
            </AppLabel>
            <FmsFieldButton field="Comments" />
          </div>
          <Textarea
            id="Comments"
            className="mt-1 h-24 max-w-95"
            {...commentsField}
            onChange={(e) => {
              setValue("Comments", e.target.value, { shouldDirty: true });
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={isFooterDisabled}
          />
          <div className="mt-2 flex max-w-95 items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Add any additional notes for this document.
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              {commentsLength} characters
            </span>
          </div>
        </div>

        <div className="mt-2 -mt-12 space-y-1 rounded-lg border border-gray-300 bg-slate-100 p-4 text-sm">
          {hasFieldAccess("TotalBeforeDiscount") && (
            <div className="grid grid-cols-2 items-center gap-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Total Before Discounts
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="TotalBeforeDiscount"
                  className="h-7 rounded-sm border-0 bg-slate-200 pr-10 text-right"
                  value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, "")}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">
                  {currency}
                </span>
              </div>
            </div>
          )}

          {hasFieldAccess("DiscountPercent") && (
            <div className="grid grid-cols-2 items-center gap-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                {config.isDownPayment ? "DPM" : "Discount"}
              </AppLabel>
              <div className="flex items-center gap-2">
                <div className="relative flex-[1.5]">
                  <Input
                    data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    className="h-7 rounded-sm border-0 pr-6 text-right"
                    value={discountPercent}
                    onChange={(e) =>
                      setDiscountPercent(
                        Math.min(100, Math.max(0, Number(e.target.value) || 0))
                      )
                    }
                    disabled={isFooterDisabled}
                  />
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">
                    %
                  </span>
                </div>
                <div className="relative flex-[2.5]">
                  <Input
                    data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
                    type="number"
                    step="any"
                    className="h-7 rounded-sm border-0 pr-10 text-right"
                    value={
                      config.isDownPayment
                        ? (
                            (Number(TotalBeforeDiscount) *
                              Number(discountPercent)) /
                            100
                          ).toFixed(2)
                        : discSum.toFixed(2)
                    }
                    onChange={(e) => setDiscountSum(Number(e.target.value))}
                    readOnly={config.isDownPayment}
                    disabled={isFooterDisabled || config.isDownPayment}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">
                    {currency}
                  </span>
                </div>
              </div>
            </div>
          )}

          {hasFieldAccess("TotalFreight") && (
            <div className="grid grid-cols-2 items-center gap-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Freight
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="TotalFreight"
                  className="h-7 rounded-sm border-0 bg-slate-200 pr-10 text-right"
                  value={formatCurrency(TotalFreight)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">
                  {currency}
                </span>
              </div>
            </div>
          )}

          {hasFieldAccess("Rounding") && (
            <div className="grid grid-cols-2 items-center gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-3 w-3"
                  disabled={isFooterDisabled}
                />
                <AppLabel className="w-24 shrink-0 cursor-pointer px-0 text-xs font-semibold text-slate-700">
                  Rounding
                </AppLabel>
              </label>
              <div className="relative">
                <Input
                  data-fms-field="Rounding"
                  type="number"
                  step="any"
                  className="h-7 rounded-sm border-0 pr-10 text-right"
                  value={rounding}
                  onChange={(e) => setRounding(Number(e.target.value))}
                  disabled={isFooterDisabled}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">
                  {currency}
                </span>
              </div>
            </div>
          )}

          {hasFieldAccess("TaxTotal") && (
            <div className="grid grid-cols-2 items-center gap-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Tax
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="TaxTotal"
                  className="h-7 rounded-sm border-0 bg-slate-200 pr-10 text-right"
                  value={TaxTotal.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">
                  {currency}
                </span>
              </div>
            </div>
          )}

          {hasFieldAccess("DocTotal") && (
            <div className="grid grid-cols-2 items-center gap-2 border-t border-gray-300 pt-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Total
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="DocTotal"
                  className="h-7 rounded-sm border-0 bg-white pr-10 text-right font-bold"
                  value={DocTotal.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-900">
                  {currency}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
