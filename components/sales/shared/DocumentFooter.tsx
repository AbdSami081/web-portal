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
      <div className={`flex items-center gap-4 mt-6`}>
      </div>

      <div className="grid grid-cols-2 gap-20">
        <div>
          {isFieldVisible("SalesPersonCode") && (
            <div className="mb-1" data-fms-field="SalesPersonCode">
             <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                             Sales Employee
                           </AppLabel>
             
             
              <Select
                value={salesPersonCode !== null && salesPersonCode !== undefined ? String(salesPersonCode) : "-1"}
                onValueChange={(val) => setSalesPersonCode(val === "" ? null : Number(val))}
                disabled={isFooterDisabled || !isFieldEnabled("SalesPersonCode")}
              >
                <SelectTrigger id="SalesPersonCode" className="!h-7 w-full max-w-95 mt-1">
                  <SelectValue placeholder="Select sales employee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Sales Employee</SelectLabel>
                    {salesPersons.map((p) => (
                      <SelectItem key={p.SalesEmployeeCode} value={String(p.SalesEmployeeCode)}>
                        {p.SalesEmployeeName}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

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
            className="h-24 mt-1 max-w-95"
            {...commentsField}
            onChange={(e) => {
              setValue("Comments", e.target.value, { shouldDirty: true });
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={docStatus === "bost_Close"}
          />
        </div>

        <div className={`mt-2 space-y-1 bg-slate-100 border border-gray-300 p-4 rounded-lg text-sm -mt-12`}>
          {isFieldVisible("TotalBeforeDiscount") && (
            <div className="grid grid-cols-2 gap-2 items-center">
               <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Total Before Discounts
              </AppLabel>
              <div className="relative">
                 <Input
                  data-fms-field="TotalBeforeDiscount"
                  className="h-7 rounded-sm border-0 text-right bg-slate-200 pr-10"
                  value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {isFieldVisible("DiscountPercent") && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                {config.isDownPayment ? "DPM" : "Discount"}
              </AppLabel>
              <div className="flex gap-2 items-center">
                <div className="relative flex-[1.5]">
                  <Input
                    data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    className="h-7 rounded-sm border-0 text-right pr-6"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    disabled={isFooterDisabled || !isFieldEnabled("DiscountPercent")}
                  />
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
                </div>
                <div className="relative flex-[2.5]">
                  <Input
                    data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
                    type="number"
                    step="any"
                    className="h-7 rounded-sm border-0 text-right pr-10"
                    value={
                      config.isDownPayment
                        ? ((Number(TotalBeforeDiscount) * Number(discountPercent)) / 100).toFixed(2)
                        : discSum.toFixed(2)
                    }
                    onChange={(e) => setDiscountSum(Number(e.target.value))}
                    readOnly={config.isDownPayment}
                    disabled={isFooterDisabled || !isFieldEnabled("DiscountSum") || config.isDownPayment}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
                </div>
              </div>
            </div>
          )}

          {}
          {isFieldVisible("TotalFreight") && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <div className="flex items-center gap-1">
                <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                  Freight
                </AppLabel>
              </div>
              <div className="relative">
                <Input
                  data-fms-field="TotalFreight"
                  className="h-7 rounded-sm border-0 text-right bg-slate-200 pr-10"
                  value={TotalFreight.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {}
          {isFieldVisible("Rounding") && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <div className="flex items-center gap-2">
                <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled || !isFieldEnabled("Rounding")} />
                <AppLabel className="w-24 shrink-0 cursor-pointer px-0 text-xs font-semibold text-slate-700">
                  Rounding
                </AppLabel>
              </div>
              <div className="relative">
                <Input
                  data-fms-field="Rounding"
                  type="number"
                  step="any"
                  className="h-7 rounded-sm border-0 text-right pr-10"
                  value={rounding}
                  onChange={(e) => setRounding(Number(e.target.value))}
                  disabled={
                    isFooterDisabled || !isFieldEnabled("RoundingValue")
                  }
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {}
          {isFieldVisible("TaxTotal") && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Tax
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="TaxTotal"
                  className="h-7 rounded-sm border-0 text-right bg-slate-200 pr-10"
                  value={TaxTotal.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {}
          {isFieldVisible("DocTotal") && (
            <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
              <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
                Total
              </AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="DocTotal"
                  className="h-7 rounded-sm border-0 text-right bg-white font-bold pr-10"
                  value={DocTotal.toFixed(2)}
                  disabled={isFooterDisabled || !isFieldEnabled("DocTotal")}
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




/////////////// OLD CODE ABOVE ///////////////////////



//////// NEW CODE BELOW ///////////////////////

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
// import { MessageSquare, Receipt, Wallet } from "lucide-react";
// import { Button } from "@/components/ui/button";

// export default function DocumentFooter() {
//     const { watch, register, setValue } = useFormContext();
//     const config = useSalesDocConfig();
//     const {
//         DocTotal,
//         TaxTotal,
//         TotalBeforeDiscount,
//         rounding = 0,
//         discountPercent = 0,
//         currency,
//         setRounding,
//         setDiscountPercent,
//         setDiscountSum,
//         setComments,
//         TotalFreight = 0,
//         discSum = 0,
//         fieldAccess,
//         salesPersonCode,
//         setSalesPersonCode,
//     } = useSalesDocument();

//     const salesPersons = useSalesPersonsStore((s) => s.salesPersons);

//     const isFieldEnabled = (fieldName: string) => {
//         return getFieldSettings(config.type, "headerFieds", fieldName).enable !== false;
//     };

//     const isFieldVisible = (fieldName: string) => {
//         return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "headerFieds", fieldName).visible !== false;
//     };

//     const docStatus = watch("DocStatus");
//     const docEntry = watch("DocEntry");
//     const isLoadedDocument = docEntry && Number(docEntry) > 0;
//     const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";

//     const commentsField = register("Comments");
//     const { triggerFMS } = useFmsContext();
//     const commentsValue = watch("Comments") || "";
//     const commentsLength = typeof commentsValue === "string" ? commentsValue.length : 0;

//     return (
//         <>
//             <div className="font-[Arial,Tahoma,sans-serif] text-[12px] font-normal leading-[18px] text-[#171E26] mt-10 ">
//                 <div className="grid w-full grid-cols-1 items-start gap-x-8 gap-y-4 lg:grid-cols-2">

//                     {/* LEFT COLUMN */}
//                     <div className="flex min-w-0 w-full flex-col gap-1">

//                         {isFieldVisible("SalesPersonCode") && (
//                             <div className="flex w-full min-w-0 items-center gap-0">
//                                 <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
//                                              Branch
//                                            </AppLabel>
//                                 <Select
//                                     value={salesPersonCode !== null && salesPersonCode !== undefined ? String(salesPersonCode) : "-1"}
//                                     onValueChange={(val) => setSalesPersonCode(val === "" ? null : Number(val))}
//                                     disabled={isFooterDisabled || !isFieldEnabled("SalesPersonCode")}
//                                 >
//                                     <SelectTrigger
//                                         className="!h-7 w-48 min-w-0 rounded-sm border border-[#818689] bg-[#D0D3D6] px-3 py-0 text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
//                                     >
//                                         <SelectValue />
//                                     </SelectTrigger>

//                                     <SelectContent>
//                                         <SelectGroup>
//                                             <SelectLabel>Sales Employee</SelectLabel>
//                                             {salesPersons.map((p) => (
//                                                 <SelectItem key={p.SalesEmployeeCode} value={String(p.SalesEmployeeCode)}>
//                                                     {p.SalesEmployeeName}
//                                                 </SelectItem>
//                                             ))}
//                                         </SelectGroup>
//                                     </SelectContent>
//                                 </Select>
//                             </div>
//                         )}





//       <div className="flex w-full min-w-0 items-center gap-0">
//               <AppLabel className="w-24 shrink-0 px-0 text-xs font-semibold text-slate-700">
//                Remarks
//               </AppLabel>
    
//              <Textarea
//             id="Comments"
//             className="h-24 max-w-95 rounded-sm border border-[#818689] bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none disabled:cursor-default disabled:opacity-100"
//             {...commentsField}
//             onChange={(e) => {
//               setValue("Comments", e.target.value, { shouldDirty: true });
//               setComments(e.target.value);
//             }}
//             onKeyDown={fmsKeyDown("Comments", triggerFMS)}
         
//             disabled={docStatus === "bost_Close"}
//           /> 
//             </div>

















//                     </div>

//                     {/* RIGHT COLUMN */}
//                     <div className="flex min-w-0 w-full flex-col gap-1 lg:items-end">

//                         {/* Document Search */}
//                         <div className="flex w-full min-w-0 items-center gap-0 lg:justify-end">
//                             {/* <AppLabel className="w-28 shrink-0 text-xs font-semibold text-slate-700">
//             Search
//           </AppLabel> */}

//                             <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none">
//                                 <Input
//                                     //   ref={searchInputRef}
//                                     type="text"
//                                     className="h-7 w-48 min-w-0 rounded-sm border border-[#818689] bg-[#D0D3D6] text-sm font-medium text-slate-700 shadow-none"
//                                 //   value={searchValue}
//                                 //   onChange={(e) => setSearchValue(e.target.value)}

//                                 />


//                             </div>
//                         </div>



//                     </div>

//                 </div>
//             </div>

//         </>

//     )
// }