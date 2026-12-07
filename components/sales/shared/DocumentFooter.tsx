// import { Input } from "@/components/ui/input";
// import { AppLabel } from "@/components/Custom/AppLabel";
// import { Textarea } from "@/components/ui/textarea";
// import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
// import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
// import { useSalesDocument } from "@/stores/sales/useSalesDocument";
// import { useSalesDocConfig } from "./SalesDocumentLayout";
// import { useFormContext } from "react-hook-form";
// import { getFieldSettings } from "@/lib/config/Client/clientSettings";
// import { DocumentType } from "@/types/master/DocumentType";
// import { useFmsContext } from "@/hooks/useFMS";
// import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
// import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";

// export default function   DocumentFooter() {
//   const { watch, register, setValue } = useFormContext();
//   const config = useSalesDocConfig();
//   const {
//     DocTotal,
//     TaxTotal,
//     TotalBeforeDiscount,
//     rounding = 0,
//     discountPercent = 0,
//     currency,
//     setRounding,
//     setDiscountPercent,
//     setDiscountSum,
//     setComments,
//     TotalFreight = 0,
//     discSum = 0,
//     fieldAccess,
//     salesPersonCode,
//     setSalesPersonCode,
//   } = useSalesDocument();

//   const salesPersons = useSalesPersonsStore((s) => s.salesPersons);

//   const isFieldEnabled = (fieldName: string) => {
//     return getFieldSettings(config.type, "headerFieds", fieldName).enable !== false;
//   };

//   const isFieldVisible = (fieldName: string) => {
//     return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "headerFieds", fieldName).visible !== false;
//   };

//   const docStatus = watch("DocStatus");
//   const docEntry = watch("DocEntry");
//   const isLoadedDocument = docEntry && Number(docEntry) > 0;
//   const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";

//   const commentsField = register("Comments");
//   const { triggerFMS } = useFmsContext();

//   return (
//     <>
//       <div className={`flex items-center gap-4 mt-10`}>
//       </div>

//       <div className="grid grid-cols-2 gap-20">
//         <div>
//           {isFieldVisible("SalesPersonCode") && (
//             <div className="mb-4" data-fms-field="SalesPersonCode">
//               <AppLabel htmlFor="SalesPersonCode">Sales Employee</AppLabel>
//               <Select
//                 value={salesPersonCode !== null && salesPersonCode !== undefined ? String(salesPersonCode) : "-1"}
//                 onValueChange={(val) => setSalesPersonCode(val === "" ? null : Number(val))}
//                 disabled={isFooterDisabled || !isFieldEnabled("SalesPersonCode")}
//               >
//                 <SelectTrigger id="SalesPersonCode" className="w-full max-w-95 mt-2">
//                   <SelectValue placeholder="Select sales employee" />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectGroup>
//                     <SelectLabel>Sales Employee</SelectLabel>
//                     {salesPersons.map((p) => (
//                       <SelectItem key={p.SalesEmployeeCode} value={String(p.SalesEmployeeCode)}>
//                         {p.SalesEmployeeName}
//                       </SelectItem>
//                     ))}
//                   </SelectGroup>
//                 </SelectContent>
//               </Select>
//             </div>
//           )}

//           <div className="flex items-center gap-1">
//             <AppLabel htmlFor="Comments">Remarks</AppLabel>
//             <FmsFieldButton field="Comments" />
//           </div>
//           <Textarea
//             id="Comments"
//             className="h-24 mt-4 max-w-95"
//             {...commentsField}
//             onChange={(e) => {
//               setValue("Comments", e.target.value, { shouldDirty: true });
//               setComments(e.target.value);
//             }}
//             onKeyDown={fmsKeyDown("Comments", triggerFMS)}
//             placeholder="Enter remarks or comments..."
//             disabled={docStatus === "bost_Close"}
//           />
//         </div>

//         <div className={`mt-2 space-y-1 bg-slate-100 p-4 rounded-lg text-sm -mt-12`}>
//           {isFieldVisible("TotalBeforeDiscount") && (
//             <div className="grid grid-cols-2 gap-2 items-center">
//               <AppLabel>Total Before Discounts</AppLabel>
//               <div className="relative">
//                  <Input
//                   data-fms-field="TotalBeforeDiscount"
//                   className="h-6 text-right bg-slate-200 pr-10"
//                   value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
//                   disabled={true}
//                   readOnly
//                 />
//                 <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
//               </div>
//             </div>
//           )}

//           {isFieldVisible("DiscountPercent") && (
//             <div className="grid grid-cols-2 gap-2 items-center">
//               <AppLabel>{config.isDownPayment ? "DPM" : "Discount"}</AppLabel>
//               <div className="flex gap-2 items-center">
//                 <div className="relative flex-[1.5]">
//                   <Input
//                     data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
//                     type="number"
//                     step="any"
//                     min={0}
//                     max={100}
//                     className="h-6 text-right pr-6"
//                     value={discountPercent}
//                     onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
//                     disabled={isFooterDisabled || !isFieldEnabled("DiscountPercent")}
//                   />
//                   <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
//                 </div>
//                 <div className="relative flex-[2.5]">
//                   <Input
//                     data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
//                     type="number"
//                     step="any"
//                     className="h-6 text-right pr-10"
//                     value={
//                       config.isDownPayment
//                         ? ((Number(TotalBeforeDiscount) * Number(discountPercent)) / 100).toFixed(2)
//                         : discSum.toFixed(2)
//                     }
//                     onChange={(e) => setDiscountSum(Number(e.target.value))}
//                     readOnly={config.isDownPayment}
//                     disabled={isFooterDisabled || !isFieldEnabled("DiscountSum") || config.isDownPayment}
//                   />
//                   <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
//                 </div>
//               </div>
//             </div>
//           )}

//           {}
//           {isFieldVisible("TotalFreight") && (
//             <div className="grid grid-cols-2 gap-2 items-center">
//               <div className="flex items-center gap-1">
//                 <AppLabel>Freight</AppLabel>
//               </div>
//               <div className="relative">
//                 <Input
//                   data-fms-field="TotalFreight"
//                   className="h-6 text-right bg-slate-200 pr-10"
//                   value={TotalFreight.toFixed(2)}
//                   disabled={true}
//                   readOnly
//                 />
//                 <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
//               </div>
//             </div>
//           )}

//           {}
//           {isFieldVisible("Rounding") && (
//             <div className="grid grid-cols-2 gap-2 items-center">
//               <div className="flex items-center gap-2">
//                 <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled || !isFieldEnabled("Rounding")} />
//                 <AppLabel className="cursor-pointer">Rounding</AppLabel>
//               </div>
//               <div className="relative">
//                 <Input
//                   data-fms-field="Rounding"
//                   type="number"
//                   step="any"
//                   className="h-6 text-right pr-10"
//                   value={rounding}
//                   onChange={(e) => setRounding(Number(e.target.value))}
//                   disabled={
//                     isFooterDisabled || !isFieldEnabled("RoundingValue")
//                   }
//                 />
//                 <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
//               </div>
//             </div>
//           )}

//           {}
//           {isFieldVisible("TaxTotal") && (
//             <div className="grid grid-cols-2 gap-2 items-center">
//               <AppLabel>Tax</AppLabel>
//               <div className="relative">
//                 <Input
//                   data-fms-field="TaxTotal"
//                   className="h-6 text-right bg-slate-200 pr-10"
//                   value={TaxTotal.toFixed(2)}
//                   disabled={true}
//                   readOnly
//                 />
//                 <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
//               </div>
//             </div>
//           )}

//           {}
//           {isFieldVisible("DocTotal") && (
//             <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
//               <AppLabel className="font-bold text-sm">Total</AppLabel>
//               <div className="relative">
//                 <Input
//                   data-fms-field="DocTotal"
//                   className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
//                   value={DocTotal.toFixed(2)}
//                   disabled={isFooterDisabled || !isFieldEnabled("DocTotal")}
//                   readOnly
//                 />
//                 <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
//               </div>
//             </div>
//           )}
//         </div>
//       </div>
//     </>
//   );
// }




/////////////// OLD CODE ABOVE ///////////////////////



//////// NEW CODE BELOW ///////////////////////

import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useSalesDocConfig } from "./SalesDocumentLayout";
import { useFormContext } from "react-hook-form";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { DocumentType } from "@/types/master/DocumentType";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { MessageSquare, Receipt, Wallet } from "lucide-react";

export default function   DocumentFooter() {
  const { watch, register, setValue } = useFormContext();
  const config = useSalesDocConfig();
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
    salesPersonCode,
    setSalesPersonCode,
  } = useSalesDocument();

  const salesPersons = useSalesPersonsStore((s) => s.salesPersons);

  const isFieldEnabled = (fieldName: string) => {
    return getFieldSettings(config.type, "headerFieds", fieldName).enable !== false;
  };

  const isFieldVisible = (fieldName: string) => {
    return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "headerFieds", fieldName).visible !== false;
  };

  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";

  const commentsField = register("Comments");
  const { triggerFMS } = useFmsContext();

  return (
   
        <>
            <div className="mt-6 border-t border-slate-200" />

            <div>
                <div className="grid grid-cols-1 items-start gap-5 pt-5 xl:grid-cols-2">

                    {/* Left Column: Sales Employee + Remarks */}
                    <div className="flex min-w-0 flex-col gap-5">

                        {/* Sales Employee - directly above Remarks (outside Remarks card) */}
                        {isFieldVisible("SalesPersonCode") && (
                            <div
                                className="min-w-0"
                                data-fms-field="SalesPersonCode"
                            >
                                <div className="w-full">
                                    <AppLabel
                                        htmlFor="SalesPersonCode"
                                        className="mb-1.5 block text-xs font-semibold text-slate-700"
                                    >
                                        Sales Employee
                                    </AppLabel>

                                    <Select
                                        value={
                                            salesPersonCode !== null &&
                                                salesPersonCode !== undefined
                                                ? String(salesPersonCode)
                                                : "-1"
                                        }
                                        onValueChange={(val) =>
                                            setSalesPersonCode(
                                                val === "" ? null : Number(val)
                                            )
                                        }
                                        disabled={
                                            isFooterDisabled ||
                                            !isFieldEnabled("SalesPersonCode")
                                        }
                                    >
                                        <SelectTrigger
                                            id="SalesPersonCode"
                                            className="h-9 w-full rounded-md border border-slate-200 bg-white text-sm shadow-sm transition-colors hover:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                        >
                                            <SelectValue placeholder="Select sales employee" />
                                        </SelectTrigger>

                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Sales Employee</SelectLabel>

                                                {salesPersons.map((p) => (
                                                    <SelectItem
                                                        key={p.SalesEmployeeCode}
                                                        value={String(p.SalesEmployeeCode)}
                                                    >
                                                        {p.SalesEmployeeName}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}

                        {/* Remarks Section */}
                        <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

                            <div className="flex items-center gap-2.5 border-b border-[#ECF3FF]  bg-[#ECF3FF] px-3 py-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-md border bg-[#ECF3FF]  text-[#465fff] border-slate-200 ">
                                    <MessageSquare className="h-4 w-4 bg-[#ECF3FF]  text-[#465fff]" />
                                </div>

                                <div>
                                    <h3 className="text-sm font-semibold   text-[#465fff] ">
                                        Remarks
                                    </h3>
                                </div>
                            </div>

                            <div className="p-4">
                                <Textarea
                                    id="Comments"
                                    className="min-h-32 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-5 text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-2 focus-visible:ring-slate-200 disabled:bg-slate-50"
                                    {...commentsField}
                                    onChange={(e) => {
                                        setValue("Comments", e.target.value, {
                                            shouldDirty: true,
                                        });
                                        setComments(e.target.value);
                                    }}
                                    placeholder="Enter remarks or comments..."
                                    disabled={docStatus === "bost_Close"}
                                />

                                <div className="mt-2 flex items-center justify-between">
                                    <span className="text-[11px] text-slate-400">
                                        Add any additional notes for this document.
                                    </span>

                                    <span className="text-[11px] font-medium text-slate-500">
                                        {commentsField.value?.length ?? 0} characters
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Document Totals Section */}
                    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

                        <div className="flex items-center gap-2.5 border-b border-[#ECF3FF]  bg-[#ECF3FF] px-4 py-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-md border bg-[#ECF3FF]  text-[#465fff] border-slate-200 ">
                                <Receipt className="h-4 w-4 bg-[#ECF3FF]  text-[#465fff]" />
                            </div>

                            <div>
                                <h3 className="text-sm font-semibold   text-[#465fff] ">
                                    Document Totals
                                </h3>
                            </div>
                        </div>

                        <div className="space-y-1 p-4">

                            {/* Total Before Discount */}
                            {isFieldVisible("TotalBeforeDiscount") && (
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
                                            PKR
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Discount */}
                            {isFieldVisible("DiscountPercent") && (
                                <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:items-center sm:gap-4">
                                    <AppLabel className="text-xs font-medium text-slate-600">
                                        Discount
                                    </AppLabel>

                                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">

                                        <div className="relative">
                                            <Input
                                                type="number"
                                                step="any"
                                                className="h-7 rounded-md border-slate-200 pr-7 text-right text-sm tabular-nums focus-visible:ring-slate-200"
                                                value={discountPercent}
                                                onChange={(e) =>
                                                    setDiscountPercent(Number(e.target.value))
                                                }
                                                disabled={
                                                    isFooterDisabled ||
                                                    !isFieldEnabled("DiscountPercent")
                                                }
                                            />

                                            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                                                %
                                            </span>
                                        </div>

                                        <div className="relative">
                                            <Input
                                                type="number"
                                                step="any"
                                                className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
                                                value={discSum.toFixed(2)}
                                                onChange={(e) =>
                                                    setDiscountSum(Number(e.target.value))
                                                }
                                                disabled={
                                                    isFooterDisabled ||
                                                    !isFieldEnabled("DiscountSum")
                                                }
                                            />

                                            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                                PKR
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Freight */}
                            {isFieldVisible("TotalFreight") && (
                                <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
                                    <AppLabel className="text-xs font-medium text-slate-600">
                                        Freight
                                    </AppLabel>

                                    <div className="relative">
                                        <Input
                                            className="h-7 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
                                            value={TotalFreight.toFixed(2)}
                                            disabled
                                            readOnly
                                        />

                                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                            PKR
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Rounding */}
                            {isFieldVisible("Rounding") && (
                                <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
                                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                                        <input
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-slate-300 accent-slate-800 focus:ring-slate-400"
                                            disabled={
                                                isFooterDisabled ||
                                                !isFieldEnabled("Rounding")
                                            }
                                        />
                                        Rounding
                                    </label>

                                    <div className="relative">
                                        <Input
                                            type="number"
                                            step="any"
                                            className="h-7 rounded-md border-slate-200 pr-14 text-right text-sm tabular-nums focus-visible:ring-slate-200"
                                            value={rounding}
                                            onChange={(e) =>
                                                setRounding(Number(e.target.value))
                                            }
                                            disabled={
                                                isFooterDisabled ||
                                                !isFieldEnabled("RoundingValue")
                                            }
                                        />

                                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                                            PKR
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Tax */}
                            {isFieldVisible("TaxTotal") && (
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
                                            PKR
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Final Total */}
                            {isFieldVisible("DocTotal") && (
                                <div className="mt-4 rounded-md border  border-[#ECF3FF]  bg-[#ECF3FF]  text-[#465fff]  px-2 py-1 shadow-sm">
                                    <div className="flex items-center justify-between gap-3">

                                        <div className="flex min-w-0 items-center gap-2.5  ">
                                            <div className="flex h-8 w-8 shrink-0 items-center border border-slate-200  justify-center rounded-md bg-[#ECF3FF]  text-[#465fff] ">
                                                <Wallet className="h-4 w-4 bg-[#ECF3FF]  text-[#465fff]" />
                                            </div>

                                            <div> 
                                                <AppLabel className="text-sm font-semibold  text-[#465fff]">
                                                    Total Amount
                                                </AppLabel>
                                            </div>
                                        </div>

                                        <div className="relative min-w-0 flex-1">
                                            <Input
                                                className="h-10 border-0 bg-transparent pr-12 text-right text-lg font-bold tabular-nums  text-[#465fff] shadow-none focus-visible:ring-1 focus-visible:ring-white/30 disabled:cursor-default disabled:opacity-100"
                                                value={DocTotal.toFixed(2)}
                                                disabled
                                                readOnly
                                            />

                                            <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px] font-bold  text-[#465fff]">
                                                PKR
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </>
  );
}
