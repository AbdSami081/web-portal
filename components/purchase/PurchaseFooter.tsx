import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { useFormContext } from "react-hook-form";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { usePurchaseDocConfig } from "./PurchaseDocumentLayout";
import { MessageSquare, Receipt, Wallet } from "lucide-react";

export function PurchaseFooter() {
  const { watch, register, setValue } = useFormContext();
  const { triggerFMS } = useFmsContext();
  const config = usePurchaseDocConfig();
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

  return (
    // <>
    //   <div className={`flex items-center gap-4 mt-10`}>
    //   </div>

    //   <div className="grid grid-cols-2 gap-20">
    //     <div>
    //       <div className="flex items-center gap-1">
    //         <AppLabel htmlFor="Comments">Remarks</AppLabel>
    //         <FmsFieldButton field="Comments" />
    //       </div>
    //       <Textarea
    //         id="Comments"
    //         className="h-24 mt-4 max-w-95"
    //         {...register("Comments")}
    //         onChange={(e) => {
    //           setValue("Comments", e.target.value);
    //           setComments(e.target.value);
    //         }}
    //         onKeyDown={fmsKeyDown("Comments", triggerFMS)}
    //         placeholder="Enter remarks or comments..."
    //         disabled={docStatus === "bost_Close"}
    //       />
    //     </div>

    //     <div className={`mt-2 space-y-3 bg-slate-100 p-4 rounded-lg text-sm -mt-12`}>
    //       {hasFieldAccess("TotalBeforeDiscount") && (
    //       <div className="grid grid-cols-2 gap-2 items-center">
    //         <AppLabel>Total Before Discount</AppLabel>
    //         <div className="relative">
    //           <Input
    //             className="h-6 text-right bg-slate-200 pr-10"
    //             value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
    //             disabled={true}
    //             readOnly
    //           />
    //           <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
    //         </div>
    //       </div>
    //       )}

    //       {hasFieldAccess("DiscountPercent") && (
    //       <div className="grid grid-cols-2 gap-2 items-center">
    //         <AppLabel>{config.isDownPayment ? "DPM" : "Discount"}</AppLabel>
    //         <div className="flex gap-2 items-center">
    //           <div className="relative flex-[1.5]">
    //             <Input
    //               data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
    //               type="number"
    //               step="any"
    //               min={0}
    //               max={100}
    //               className="h-6 text-right pr-6"
    //               value={discountPercent}
    //               onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
    //               disabled={isFooterDisabled}
    //             />
    //             <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
    //           </div>
    //           <div className="relative flex-[2.5]">
    //             <Input
    //               data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
    //               type="number"
    //               step="any"
    //               className="h-6 text-right pr-10"
    //               value={
    //                 config.isDownPayment
    //                   ? ((Number(TotalBeforeDiscount) * Number(discountPercent)) / 100).toFixed(2)
    //                   : discSum.toFixed(2)
    //               }
    //               onChange={(e) => setDiscountSum(Number(e.target.value))}
    //               readOnly={config.isDownPayment}
    //               disabled={isFooterDisabled || config.isDownPayment}
    //             />
    //             <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
    //           </div>
    //         </div>
    //       </div>
    //       )}

    //       {hasFieldAccess("TotalFreight") && (
    //       <div className="grid grid-cols-2 gap-2 items-center">
    //         <div className="flex items-center gap-1">
    //           <AppLabel>Freight</AppLabel>
    //         </div>
    //         <div className="relative">
    //           <Input
    //             className="h-6 text-right bg-slate-200 pr-10"
    //             value={formatCurrency(TotalFreight)}
    //             disabled={true}
    //             readOnly
    //           />
    //           <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
    //         </div>
    //       </div>
    //       )}

    //       {hasFieldAccess("Rounding") && (
    //       <div className="grid grid-cols-2 gap-2 items-center">
    //         <div className="flex items-center gap-2">
    //           <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled} />
    //           <AppLabel className="cursor-pointer">Rounding</AppLabel>
    //         </div>
    //         <div className="relative">
    //           <Input
    //             type="number"
    //             step="any"
    //             className="h-6 text-right pr-10"
    //             value={rounding}
    //             onChange={(e) => setRounding(Number(e.target.value))}
    //             disabled={isFooterDisabled}
    //           />
    //           <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
    //         </div>
    //       </div>
    //       )}

    //       {hasFieldAccess("TaxTotal") && (
    //       <div className="grid grid-cols-2 gap-2 items-center">
    //         <AppLabel>Tax</AppLabel>
    //         <div className="relative">
    //           <Input
    //             className="h-6 text-right bg-slate-200 pr-10"
    //             value={TaxTotal.toFixed(2)}
    //             disabled={true}
    //             readOnly
    //           />
    //           <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
    //         </div>
    //       </div>
    //       )}

    //       {hasFieldAccess("DocTotal") && (
    //       <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
    //         <AppLabel className="font-bold text-sm">Total</AppLabel>
    //         <div className="relative">
    //           <Input
    //             className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
    //             value={DocTotal.toFixed(2)}
    //             disabled={true}
    //             readOnly
    //           />
    //           <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
    //         </div>
    //       </div>
    //       )}
    //     </div>
    //   </div>
    // </>



 /////////////// OLD FOOTER CODE ABOVE NEW CODE BELOW ////////

<>
  <div className="mt-6 border-t border-slate-200" />

  <div className="grid grid-cols-1 items-start gap-5 pt-5 xl:grid-cols-2">

    {/* LEFT COLUMN: REMARKS */}
    <div className="flex min-w-0 flex-col">

      {/* Remarks Card */}
      <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

        {/* Card Header */}
        <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
            <MessageSquare className="h-4 w-4" />
          </div>

          <div className="flex items-center gap-2">
            <AppLabel
              htmlFor="Comments"
              className="text-sm font-semibold text-slate-800"
            >
              Remarks
            </AppLabel>

            <FmsFieldButton field="Comments" />
          </div>
        </div>

        {/* Card Content */}
        <div className="p-4">
          <Textarea
            id="Comments"
            className="min-h-32 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-5 text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-2 focus-visible:ring-slate-200 disabled:bg-slate-50"
            {...register("Comments")}
            onChange={(e) => {
              setValue("Comments", e.target.value);
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={docStatus === "bost_Close"}
          />

          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Add any additional notes for this document.
            </span>
          </div>
        </div>
      </div>
    </div>

    {/* RIGHT COLUMN: DOCUMENT TOTALS */}
    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

      {/* Card Header */}
      <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
          <Receipt className="h-4 w-4" />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-800">
            Document Totals
          </h3>
        </div>
      </div>

      {/* Totals Content */}
      <div className="space-y-3 p-4">

        {/* Total Before Discount */}
        {hasFieldAccess("TotalBeforeDiscount") && (
          <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">

            <AppLabel className="text-xs font-medium text-slate-600">
              Total Before Discount
            </AppLabel>

            <div className="relative">
              <Input
                className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm font-medium tabular-nums text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
                value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, "")}
                disabled
                readOnly
              />

              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                {currency}
              </span>
            </div>
          </div>
        )}

        {/* Discount / Down Payment */}
        {hasFieldAccess("DiscountPercent") && (
          <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:items-center sm:gap-4">

            <AppLabel className="text-xs font-medium text-slate-600">
              {config.isDownPayment ? "DPM" : "Discount"}
            </AppLabel>

            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">

              {/* Discount Percentage */}
              <div className="relative">
                <Input
                  data-fms-field={
                    config.isDownPayment
                      ? "DownPaymentPercentage"
                      : "DiscountPercent"
                  }
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  className="h-7 rounded-md border-slate-200 pr-7 text-right text-sm tabular-nums focus-visible:ring-slate-200"
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(
                      Math.min(
                        100,
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    )
                  }
                  disabled={isFooterDisabled}
                />

                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  %
                </span>
              </div>

              {/* Discount Amount */}
              <div className="relative">
                <Input
                  data-fms-field={
                    config.isDownPayment
                      ? "DownPaymentAmount"
                      : "DiscountSum"
                  }
                  type="number"
                  step="any"
                  className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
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
                  disabled={
                    isFooterDisabled || config.isDownPayment
                  }
                />

                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                  {currency}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Freight */}
        {hasFieldAccess("TotalFreight") && (
          <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">

            <AppLabel className="text-xs font-medium text-slate-600">
              Freight
            </AppLabel>

            <div className="relative">
              <Input
                className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
                value={formatCurrency(TotalFreight)}
                disabled
                readOnly
              />

              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                {currency}
              </span>
            </div>
          </div>
        )}

        {/* Rounding */}
        {hasFieldAccess("Rounding") && (
          <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 accent-slate-800 focus:ring-slate-400"
                disabled={isFooterDisabled}
              />
              Rounding
            </label>

            <div className="relative">
              <Input
                type="number"
                step="any"
                className="h-7 rounded-md border-slate-200 pr-14 text-right text-sm tabular-nums focus-visible:ring-slate-200"
                value={rounding}
                onChange={(e) => setRounding(Number(e.target.value))}
                disabled={isFooterDisabled}
              />

              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                {currency}
              </span>
            </div>
          </div>
        )}

        {/* Tax */}
        {hasFieldAccess("TaxTotal") && (
          <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">

            <AppLabel className="text-xs font-medium text-slate-600">
              Tax
            </AppLabel>

            <div className="relative">
              <Input
                className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
                value={TaxTotal.toFixed(2)}
                disabled
                readOnly
              />

              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                {currency}
              </span>
            </div>
          </div>
        )}

        {/* Final Total */}
        {hasFieldAccess("DocTotal") && (
          <div className="mt-4 rounded-md border border-slate-800 bg-slate-800 px-3 py-2 shadow-sm">

            <div className="flex items-center justify-between gap-3">

              {/* Total Label */}
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-100">
                  <Wallet className="h-4 w-4" />
                </div>

                <AppLabel className="text-sm font-semibold text-white">
                  Total Amount
                </AppLabel>
              </div>

              {/* Total Amount */}
              <div className="relative min-w-0 flex-1">
                <Input
                  className="h-10 border-0 bg-transparent pr-12 text-right text-lg font-bold tabular-nums text-white shadow-none focus-visible:ring-1 focus-visible:ring-white/30 disabled:cursor-default disabled:opacity-100"
                  value={DocTotal.toFixed(2)}
                  disabled
                  readOnly
                />

                <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">
                  {currency}
                </span>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>

  </div>
</>














  );
}
