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

export default function DummyDocumentFooter() {
    // const { watch, register, setValue } = useFormContext();
    // const config = useSalesDocConfig();
    // const {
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
    //     discSum = 0
    // } = useSalesDocument();

    // const isFieldEnabled = (fieldName: string) => {
    //     return getFieldSettings(config.type, "headerFieds", fieldName).enable !== false;
    // };

    // const isFieldVisible = (fieldName: string) => {
    //     return getFieldSettings(config.type, "headerFieds", fieldName).visible !== false;
    // };

    // const docStatus = watch("DocStatus");
    // const docEntry = watch("DocEntry");
    // const isLoadedDocument = docEntry && Number(docEntry) > 0;
    // const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";



    // const commentsField = register("Comments");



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





        // <>
        //     <div className="mt-6 border-t border-slate-200" />


        // <div>

        // {/* Sales Employee - Outside Remarks Section */} 
        //         {isFieldVisible("SalesPersonCode") && (
        //             <div
        //                 className="min-w-0 xl:col-span-2 pt-5"
        //                 data-fms-field="SalesPersonCode"
        //             >
        //                 <div className="w-full">
        //                     <AppLabel
        //                         htmlFor="SalesPersonCode"
        //                         className="mb-1.5 block text-xs font-semibold text-slate-700"
        //                     >
        //                         Sales Employee
        //                     </AppLabel>

        //                     <Select
        //                         value={
        //                             salesPersonCode !== null &&
        //                             salesPersonCode !== undefined
        //                                 ? String(salesPersonCode)
        //                                 : "-1"
        //                         }
        //                         onValueChange={(val) =>
        //                             setSalesPersonCode(
        //                                 val === "" ? null : Number(val)
        //                             )
        //                         }
        //                         disabled={
        //                             isFooterDisabled ||
        //                             !isFieldEnabled("SalesPersonCode")
        //                         }
        //                     >
        //                         <SelectTrigger
        //                             id="SalesPersonCode"
        //                             className="h-9 w-full rounded-md border border-slate-200 bg-white text-sm shadow-sm transition-colors hover:border-slate-400 focus:ring-2 focus:ring-slate-200"
        //                         >
        //                             <SelectValue placeholder="Select sales employee" />
        //                         </SelectTrigger>

        //                         <SelectContent>
        //                             <SelectGroup>
        //                                 <SelectLabel>Sales Employee</SelectLabel>

        //                                 {salesPersons.map((p) => (
        //                                     <SelectItem
        //                                         key={p.SalesEmployeeCode}
        //                                         value={String(p.SalesEmployeeCode)}
        //                                     >
        //                                         {p.SalesEmployeeName}
        //                                     </SelectItem>
        //                                 ))}
        //                             </SelectGroup>
        //                         </SelectContent>
        //                     </Select>
        //                 </div>
        //             </div>
        //         )} 
        //     <div className="grid grid-cols-1 items-start gap-5 pt-5 xl:grid-cols-2">

        //        Sales Employee - Outside Remarks Section
        //         {isFieldVisible("SalesPersonCode") && (
        //             <div
        //                 className="min-w-0 xl:col-span-2"
        //                 data-fms-field="SalesPersonCode"
        //             >
        //                 <div className="w-full">
        //                     <AppLabel
        //                         htmlFor="SalesPersonCode"
        //                         className="mb-1.5 block text-xs font-semibold text-slate-700"
        //                     >
        //                         Sales Employee
        //                     </AppLabel>

        //                     <Select
        //                         value={
        //                             salesPersonCode !== null &&
        //                             salesPersonCode !== undefined
        //                                 ? String(salesPersonCode)
        //                                 : "-1"
        //                         }
        //                         onValueChange={(val) =>
        //                             setSalesPersonCode(
        //                                 val === "" ? null : Number(val)
        //                             )
        //                         }
        //                         disabled={
        //                             isFooterDisabled ||
        //                             !isFieldEnabled("SalesPersonCode")
        //                         }
        //                     >
        //                         <SelectTrigger
        //                             id="SalesPersonCode"
        //                             className="h-9 w-full rounded-md border border-slate-200 bg-white text-sm shadow-sm transition-colors hover:border-slate-400 focus:ring-2 focus:ring-slate-200"
        //                         >
        //                             <SelectValue placeholder="Select sales employee" />
        //                         </SelectTrigger>

        //                         <SelectContent>
        //                             <SelectGroup>
        //                                 <SelectLabel>Sales Employee</SelectLabel>

        //                                 {salesPersons.map((p) => (
        //                                     <SelectItem
        //                                         key={p.SalesEmployeeCode}
        //                                         value={String(p.SalesEmployeeCode)}
        //                                     >
        //                                         {p.SalesEmployeeName}
        //                                     </SelectItem>
        //                                 ))}
        //                             </SelectGroup>
        //                         </SelectContent>
        //                     </Select>
        //                 </div>
        //             </div>
        //         )} 

        //         {/* Remarks Section */}
        //         <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

        //             <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
        //                 <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
        //                     <MessageSquare className="h-4 w-4" />
        //                 </div>

        //                 <div>
        //                     <h3 className="text-sm font-semibold text-slate-800">
        //                         Remarks
        //                     </h3>
        //                 </div>
        //             </div>

        //             <div className="p-4">
        //                 <Textarea
        //                     id="Comments"
        //                     className="min-h-32 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-5 text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-2 focus-visible:ring-slate-200 disabled:bg-slate-50"
        //                     {...commentsField}
        //                     onChange={(e) => {
        //                         setValue("Comments", e.target.value, {
        //                             shouldDirty: true,
        //                         });
        //                         setComments(e.target.value);
        //                     }}
        //                     placeholder="Enter remarks or comments..."
        //                     disabled={docStatus === "bost_Close"}
        //                 />

        //                 <div className="mt-2 flex items-center justify-between">
        //                     <span className="text-[11px] text-slate-400">
        //                         Add any additional notes for this document.
        //                     </span>

        //                     <span className="text-[11px] font-medium text-slate-500">
        //                         {commentsField.value?.length ?? 0} characters
        //                     </span>
        //                 </div>
        //             </div>
        //         </div>

        //         {/* Document Totals Section */}
        //         <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

        //             <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3">
        //                 <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
        //                     <Receipt className="h-4 w-4" />
        //                 </div>

        //                 <div>
        //                     <h3 className="text-sm font-semibold text-slate-800">
        //                         Document Totals
        //                     </h3>
        //                 </div>
        //             </div>

        //             <div className="space-y-3 p-4">

        //                 {/* Total Before Discount */}
        //                 {isFieldVisible("TotalBeforeDiscount") && (
        //                     <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
        //                         <AppLabel className="text-xs font-medium text-slate-600">
        //                             Total Before Discount
        //                         </AppLabel>

        //                         <div className="relative">
        //                             <Input
        //                                 className="h-9 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm font-medium tabular-nums text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
        //                                 value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, "")}
        //                                 disabled
        //                                 readOnly
        //                             />

        //                             <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
        //                                 PKR
        //                             </span>
        //                         </div>
        //                     </div>
        //                 )}

        //                 {/* Discount */}
        //                 {isFieldVisible("DiscountPercent") && (
        //                     <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:items-center sm:gap-4">
        //                         <AppLabel className="text-xs font-medium text-slate-600">
        //                             Discount
        //                         </AppLabel>

        //                         <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">

        //                             <div className="relative">
        //                                 <Input
        //                                     type="number"
        //                                     step="any"
        //                                     className="h-9 rounded-md border-slate-200 pr-7 text-right text-sm tabular-nums focus-visible:ring-slate-200"
        //                                     value={discountPercent}
        //                                     onChange={(e) =>
        //                                         setDiscountPercent(Number(e.target.value))
        //                                     }
        //                                     disabled={
        //                                         isFooterDisabled ||
        //                                         !isFieldEnabled("DiscountPercent")
        //                                     }
        //                                 />

        //                                 <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
        //                                     %
        //                                 </span>
        //                             </div>

        //                             <div className="relative">
        //                                 <Input
        //                                     type="number"
        //                                     step="any"
        //                                     className="h-9 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
        //                                     value={discSum.toFixed(2)}
        //                                     onChange={(e) =>
        //                                         setDiscountSum(Number(e.target.value))
        //                                     }
        //                                     disabled={
        //                                         isFooterDisabled ||
        //                                         !isFieldEnabled("DiscountSum")
        //                                     }
        //                                 />

        //                                 <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
        //                                     PKR
        //                                 </span>
        //                             </div>
        //                         </div>
        //                     </div>
        //                 )}

        //                 {/* Freight */}
        //                 {isFieldVisible("TotalFreight") && (
        //                     <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
        //                         <AppLabel className="text-xs font-medium text-slate-600">
        //                             Freight
        //                         </AppLabel>

        //                         <div className="relative">
        //                             <Input
        //                                 className="h-9 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
        //                                 value={TotalFreight.toFixed(2)}
        //                                 disabled
        //                                 readOnly
        //                             />

        //                             <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
        //                                 PKR
        //                             </span>
        //                         </div>
        //                     </div>
        //                 )}

        //                 {/* Rounding */}
        //                 {isFieldVisible("Rounding") && (
        //                     <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
        //                         <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
        //                             <input
        //                                 type="checkbox"
        //                                 className="h-4 w-4 rounded border-slate-300 accent-slate-800 focus:ring-slate-400"
        //                                 disabled={
        //                                     isFooterDisabled ||
        //                                     !isFieldEnabled("Rounding")
        //                                 }
        //                             />
        //                             Rounding
        //                         </label>

        //                         <div className="relative">
        //                             <Input
        //                                 type="number"
        //                                 step="any"
        //                                 className="h-9 rounded-md border-slate-200 pr-14 text-right text-sm tabular-nums focus-visible:ring-slate-200"
        //                                 value={rounding}
        //                                 onChange={(e) =>
        //                                     setRounding(Number(e.target.value))
        //                                 }
        //                                 disabled={
        //                                     isFooterDisabled ||
        //                                     !isFieldEnabled("RoundingValue")
        //                                 }
        //                             />

        //                             <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
        //                                 PKR
        //                             </span>
        //                         </div>
        //                     </div>
        //                 )}

        //                 {/* Tax */}
        //                 {isFieldVisible("TaxTotal") && (
        //                     <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)] sm:gap-4">
        //                         <AppLabel className="text-xs font-medium text-slate-600">
        //                             Tax
        //                         </AppLabel>

        //                         <div className="relative">
        //                             <Input
        //                                 className="h-9 rounded-md border-slate-200 bg-slate-50 pr-14 text-right text-sm tabular-nums text-slate-700 disabled:cursor-default disabled:opacity-100"
        //                                 value={TaxTotal.toFixed(2)}
        //                                 disabled
        //                                 readOnly
        //                             />

        //                             <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
        //                                 PKR
        //                             </span>
        //                         </div>
        //                     </div>
        //                 )}

        //                 {/* Final Total */}
        //                 {isFieldVisible("DocTotal") && (
        //                     <div className="mt-4 rounded-md border border-slate-800 bg-slate-900 px-2 py-2 shadow-sm">
        //                         <div className="flex items-center justify-between gap-3">

        //                             <div className="flex min-w-0 items-center gap-2.5">
        //                                 <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-100">
        //                                     <Wallet className="h-4 w-4" />
        //                                 </div>

        //                                 <div>
        //                                     <AppLabel className="text-sm font-semibold text-white">
        //                                         Total Amount
        //                                     </AppLabel>
        //                                 </div>
        //                             </div>

        //                             <div className="relative min-w-0 flex-1">
        //                                 <Input
        //                                     className="h-10 border-0 bg-transparent pr-12 text-right text-lg font-bold tabular-nums text-white shadow-none focus-visible:ring-1 focus-visible:ring-white/30 disabled:cursor-default disabled:opacity-100"
        //                                     value={DocTotal.toFixed(2)}
        //                                     disabled
        //                                     readOnly
        //                                 />

        //                                 <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">
        //                                     PKR
        //                                 </span>
        //                             </div>
        //                         </div>
        //                     </div>
        //                 )}
        //             </div>
        //         </div>
        //     </div>
        //     </div>
        // </>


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

                            <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
                                    <MessageSquare className="h-4 w-4" />
                                </div>

                                <div>
                                    <h3 className="text-sm font-semibold text-slate-800">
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
                                        {/* {commentsField.value?.length ?? 0} characters */}
                                             {watch("Comments")?.length ?? 0}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Document Totals Section */}
                    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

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
                                <div className="mt-4 rounded-md border  border-slate-800 bg-slate-800 px-2 py-1 shadow-sm">
                                    <div className="flex items-center justify-between gap-3">

                                        <div className="flex min-w-0 items-center gap-2.5">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-100">
                                                <Wallet className="h-4 w-4" />
                                            </div>

                                            <div>
                                                <AppLabel className="text-sm font-semibold text-white">
                                                    Total Amount
                                                </AppLabel>
                                            </div>
                                        </div>

                                        <div className="relative min-w-0 flex-1">
                                            <Input
                                                className="h-10 border-0 bg-transparent pr-12 text-right text-lg font-bold tabular-nums text-white shadow-none focus-visible:ring-1 focus-visible:ring-white/30 disabled:cursor-default disabled:opacity-100"
                                                value={DocTotal.toFixed(2)}
                                                disabled
                                                readOnly
                                            />

                                            <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">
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









    )

}