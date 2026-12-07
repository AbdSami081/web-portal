import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFormContext } from "react-hook-form";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { AppLabel } from "@/components/Custom/AppLabel";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { MessageSquare } from "lucide-react";

export default function InvDocumentFooter() {
  const {
    comments,
    setComments,
    journalMemo,
    setJournalMemo,
    fieldAccess,
    salesPersonCode,
    setSalesPersonCode,
  } = useInventoryDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const salesPersons = useSalesPersonsStore((s) => s.salesPersons);

  const { triggerFMS } = useFmsContext();
  const { watch, setValue } = useFormContext();

  const formComments = watch("Comments");
  const formJournalMemo = watch("JournalMemo");

  const currentComments = typeof formComments === "string" ? formComments : (comments || "");
  const currentJournalMemo = typeof formJournalMemo === "string" ? formJournalMemo : (journalMemo || "");

  return (
    // <>
    //   {hasFieldAccess("SalesPersonCode") && (
    //     <div className="max-w-95 mb-4" data-fms-field="SalesPersonCode">
    //       <AppLabel htmlFor="SalesPersonCode">Sales Employee</AppLabel>
    //       <Select
    //         value={salesPersonCode !== null && salesPersonCode !== undefined ? String(salesPersonCode) : ""}
    //         onValueChange={(val) => setSalesPersonCode(val === "" ? null : Number(val))}
    //       >
    //         <SelectTrigger id="SalesPersonCode" className="w-full mt-2">
    //           <SelectValue placeholder="Select sales employee" />
    //         </SelectTrigger>
    //         <SelectContent>
    //           <SelectGroup>
    //             <SelectLabel>Sales Employee</SelectLabel>
    //             {salesPersons.map((p) => (
    //               <SelectItem key={p.SalesEmployeeCode} value={String(p.SalesEmployeeCode)}>
    //                 {p.SalesEmployeeName}
    //               </SelectItem>
    //             ))}
    //           </SelectGroup>
    //         </SelectContent>
    //       </Select>
    //     </div>
    //   )}

    //   <div className="grid grid-cols-2 gap-10 -mt-0">
    //     {hasFieldAccess("JournalMemo") && (
    //     <div>
    //       <AppLabel htmlFor="journalComments">Journal Remarks</AppLabel>
    //       <Textarea
    //         id="journalComments"
    //         value={currentJournalMemo}
    //         onChange={(e) => {
    //           setJournalMemo(e.target.value);
    //           setValue("JournalMemo", e.target.value, { shouldDirty: true });
    //         }}
    //         className="h-24 mt-2 w-full"
    //         placeholder="Enter journal remarks..."
    //       />
    //     </div>
    //     )}

    //     {hasFieldAccess("Comments") && (
    //     <div>
    //       <div className="flex items-center gap-1">
    //         <AppLabel htmlFor="remarks">Remarks</AppLabel>
    //         <FmsFieldButton field="Comments" />
    //       </div>
    //       <Textarea
    //         id="remarks"
    //         value={currentComments}
    //         onChange={(e) => {
    //           setComments(e.target.value);
    //           setValue("Comments", e.target.value, { shouldDirty: true });
    //         }}
    //         onKeyDown={fmsKeyDown("Comments", triggerFMS)}
    //         className="h-24 mt-2 w-full"
    //         placeholder="Enter remarks or comments..."
    //       />
    //     </div>
    //     )}
    //   </div>
    // </>



// OLD CODE ABOVE AND NEW CODE DOWN//////////////


<>
    {/* Main Footer Divider */}
    <div className="mt-6 border-t border-slate-200" />

    <div>
        <div className="grid grid-cols-1 items-start gap-5 pt-5 xl:grid-cols-2">

            {/* =====================================================
                LEFT COLUMN: SALES EMPLOYEE + JOURNAL REMARKS
            ====================================================== */}
            <div className="flex min-w-0 flex-col gap-5">

                {/* Sales Employee */}
                {hasFieldAccess("SalesPersonCode") && (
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
                                        : ""
                                }
                                onValueChange={(val) =>
                                    setSalesPersonCode(
                                        val === "" ? null : Number(val)
                                    )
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
                                        <SelectLabel>
                                            Sales Employee
                                        </SelectLabel>

                                        {salesPersons.map((p) => (
                                            <SelectItem
                                                key={p.SalesEmployeeCode}
                                                value={String(
                                                    p.SalesEmployeeCode
                                                )}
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

                {/* Journal Remarks Card */}
                {hasFieldAccess("JournalMemo") && (
                    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

                        {/* Card Header */}
                        <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">

                            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
                                <MessageSquare className="h-4 w-4" />
                            </div>

                            <div>
                                <h3 className="text-sm font-semibold text-slate-800">
                                    Journal Remarks
                                </h3>
                            </div>

                        </div>

                        {/* Card Content */}
                        <div className="p-4">

                            <Textarea
                                id="journalComments"
                                value={currentJournalMemo}
                                onChange={(e) => {
                                    setJournalMemo(e.target.value);

                                    setValue(
                                        "JournalMemo",
                                        e.target.value,
                                        {
                                            shouldDirty: true,
                                        }
                                    );
                                }}
                                className="min-h-32 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-5 text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-2 focus-visible:ring-slate-200"
                                placeholder="Enter journal remarks..."
                            />

                            <div className="mt-2 flex items-center justify-between">
                                <span className="text-[11px] text-slate-400">
                                    Add journal notes for this document.
                                </span>

                                <span className="text-[11px] font-medium text-slate-500">
                                    {currentJournalMemo?.length ?? 0} characters
                                </span>
                            </div>

                        </div>
                    </div>
                )}

            </div>

            {/* =====================================================
                RIGHT COLUMN: REMARKS
            ====================================================== */}
            {hasFieldAccess("Comments") && (
                <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

                    {/* Card Header */}
                    <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3">

                        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
                            <MessageSquare className="h-4 w-4" />
                        </div>

                        <div className="flex min-w-0 items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-800">
                                Remarks
                            </h3>

                            <FmsFieldButton field="Comments" />
                        </div>

                    </div>

                    {/* Card Content */}
                    <div className="p-4">

                        <Textarea
                            id="remarks"
                            value={currentComments}
                            onChange={(e) => {
                                setComments(e.target.value);

                                setValue(
                                    "Comments",
                                    e.target.value,
                                    {
                                        shouldDirty: true,
                                    }
                                );
                            }}
                            onKeyDown={fmsKeyDown(
                                "Comments",
                                triggerFMS
                            )}
                            className="min-h-32 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-5 text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-2 focus-visible:ring-slate-200"
                            placeholder="Enter remarks or comments..."
                        />

                        <div className="mt-2 flex items-center justify-between">
                            <span className="text-[11px] text-slate-400">
                                Add any additional notes for this document.
                            </span>

                            <span className="text-[11px] font-medium text-slate-500">
                                {currentComments?.length ?? 0} characters
                            </span>
                        </div>

                    </div>
                </div>
            )}

        </div>
    </div>
</>









  );
}
