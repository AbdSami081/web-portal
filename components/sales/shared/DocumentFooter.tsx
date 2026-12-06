import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useSalesDocConfig } from "./SalesDocumentLayout";
import { useFormContext } from "react-hook-form";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { DocumentType } from "@/types/master/DocumentType";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { sumFooterWTax } from "@/lib/sap/helpers/withholdingTaxEngine";
import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { UicFieldGrid, UicFieldSlot } from "@/components/ui-customization/UicFieldSlot";
import { UIC_SALES_HEADER_DEFAULT_ORDER } from "@/lib/config/uiCustomization/salesFieldMap";
import { useState } from "react";
import { DownPaymentsToDrawModal } from "@/modals/DownPaymentsToDrawModal";
import { getOpenDownPaymentsToDraw } from "@/api+/sap/sales/salesService";

export default function DocumentFooter() {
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
    totalDownPayment = 0,
    downPaymentsToDraw,
    setDownPaymentsToDraw,
    paidToDate = 0,
    customer,
  } = useSalesDocument();

  const [isDownPaymentPickerOpen, setIsDownPaymentPickerOpen] = useState(false);
  const balanceDue = Number(DocTotal) - Number(paidToDate);

  const salesPersons = useSalesPersonsStore((s) => s.salesPersons);

  const { SHandleWT, loaded: approvalSettingsLoaded } = useApprovalSettings();
  const bpSubjectToWithholdingTax = useWithholdingTaxStore((s) => s.bpSubjectToWithholdingTax);
  const wtaxRows = useWithholdingTaxStore((s) => s.rows);
  // Once a document's own WithholdingTaxDataCollection has been hydrated into rows,
  // keep the UI showing them regardless of the BP-liability fetch's timing - a document
  // that already carries saved WTax data should never have it silently hidden.
  const isWTaxUiEnabled =
    (approvalSettingsLoaded && SHandleWT !== "tNO" && bpSubjectToWithholdingTax === "boYES") ||
    wtaxRows.length > 0;
  const wtaxFooterAmount = sumFooterWTax(wtaxRows);

  const isFieldEnabled = (fieldName: string) => {
    return getFieldSettings(config.type, "headerFieds", fieldName).enable !== false;
  };

  const { isFieldVisible: isUicVisible } = useUicConfig();

  const isFieldVisible = (fieldName: string) => {
    return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "headerFieds", fieldName).visible !== false && isUicVisible(fieldName);
  };

  const isARInvoice = config.type === DocumentType.ARInvoice;
  const isInvoiceOrDownPaymentInvoice = config.type === DocumentType.ARInvoice || config.type === DocumentType.DownPaymentInvoice;

  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";

  const commentsField = register("Comments");
  const { triggerFMS } = useFmsContext();

  return (
    <>
      <div className={`flex items-center gap-4 mt-10`}>
      </div>

      <div className="grid grid-cols-2 gap-20">
        <UicFieldGrid variant="stack" className="flex flex-col">
          {isFieldVisible("SalesPersonCode") && (
            <UicFieldSlot fieldKey="SalesPersonCode" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.SalesPersonCode}>
            <div className="mb-4" data-fms-field="SalesPersonCode">
              <AppLabel htmlFor="SalesPersonCode">Sales Employee</AppLabel>
              <Select
                value={salesPersonCode !== null && salesPersonCode !== undefined ? String(salesPersonCode) : "-1"}
                onValueChange={(val) => setSalesPersonCode(val === "" ? null : Number(val))}
                disabled={isFooterDisabled || !isFieldEnabled("SalesPersonCode")}
              >
                <SelectTrigger id="SalesPersonCode" className="w-full max-w-95 mt-2">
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
            </UicFieldSlot>
          )}

          {isUicVisible("Comments") && (
          <UicFieldSlot fieldKey="Comments" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.Comments}>
          <div>
          <div className="flex items-center gap-1">
            <AppLabel htmlFor="Comments">Remarks</AppLabel>
            <FmsFieldButton field="Comments" />
          </div>
          <Textarea
            id="Comments"
            className="h-24 mt-4 max-w-95"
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
          </UicFieldSlot>
          )}
        </UicFieldGrid>

        <UicFieldGrid variant="stack" className="mt-2 -mt-12 flex flex-col gap-3 bg-slate-100 p-4 rounded-lg text-sm">
          {isFieldVisible("TotalBeforeDiscount") && (
            <UicFieldSlot fieldKey="TotalBeforeDiscount" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalBeforeDiscount}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel>Total Before Discount</AppLabel>
              <div className="relative">
                 <Input
                  data-fms-field="TotalBeforeDiscount"
                  className="h-6 text-right bg-slate-200 pr-10"
                  value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("DiscountPercent") && (
            <UicFieldSlot fieldKey="DiscountPercent" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DiscountPercent}>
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
                    disabled={isFooterDisabled || !isFieldEnabled("DiscountPercent")}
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
                    disabled={isFooterDisabled || !isFieldEnabled("DiscountSum") || config.isDownPayment}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
                </div>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("TotalFreight") && (
            <UicFieldSlot fieldKey="TotalFreight" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalFreight}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <div className="flex items-center gap-1">
                <AppLabel>Freight</AppLabel>
              </div>
              <div className="relative">
                <Input
                  data-fms-field="TotalFreight"
                  className="h-6 text-right bg-slate-200 pr-10"
                  value={TotalFreight.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("Rounding") && (
            <UicFieldSlot fieldKey="Rounding" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.Rounding}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <div className="flex items-center gap-2">
                <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled || !isFieldEnabled("Rounding")} />
                <AppLabel className="cursor-pointer">Rounding</AppLabel>
              </div>
              <div className="relative">
                <Input
                  data-fms-field="Rounding"
                  type="number"
                  step="any"
                  className="h-6 text-right pr-10"
                  value={rounding}
                  onChange={(e) => setRounding(Number(e.target.value))}
                  disabled={
                    isFooterDisabled || !isFieldEnabled("RoundingValue")
                  }
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("TaxTotal") && (
            <UicFieldSlot fieldKey="TaxTotal" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TaxTotal}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel>Tax</AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="TaxTotal"
                  className="h-6 text-right bg-slate-200 pr-10"
                  value={TaxTotal.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("DocTotal") && (
            <UicFieldSlot fieldKey="DocTotal" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocTotal}>
            <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
              <AppLabel className="font-bold text-sm">Total</AppLabel>
              <div className="relative">
                <Input
                  data-fms-field="DocTotal"
                  className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
                  value={DocTotal.toFixed(2)}
                  disabled={isFooterDisabled || !isFieldEnabled("DocTotal")}
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isWTaxUiEnabled && (!isInvoiceOrDownPaymentInvoice || isFieldVisible("WTaxAmount")) && (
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

          {isARInvoice && isFieldVisible("TotalDownPayment") && (
            <UicFieldSlot fieldKey="TotalDownPayment" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalDownPayment}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel>Total Down Payment</AppLabel>
              <div className="flex gap-2 items-center">
                <div className="relative flex-1">
                  <Input
                    className="h-6 text-right bg-slate-200 pr-10"
                    value={totalDownPayment.toFixed(2)}
                    disabled
                    readOnly
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 w-8 px-0"
                  disabled={isFooterDisabled}
                  onClick={() => setIsDownPaymentPickerOpen(true)}
                >
                  ...
                </Button>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isInvoiceOrDownPaymentInvoice && isFieldVisible("AppliedAmount") && (
            <UicFieldSlot fieldKey="AppliedAmount" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.AppliedAmount}>
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppLabel>Applied Amount</AppLabel>
              <div className="relative">
                <Input
                  className="h-6 text-right bg-slate-200 pr-10"
                  value={paidToDate.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isInvoiceOrDownPaymentInvoice && isFieldVisible("BalanceDue") && (
            <UicFieldSlot fieldKey="BalanceDue" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.BalanceDue}>
            <div className="grid grid-cols-2 gap-2 items-center border-t border-gray-300 pt-2">
              <AppLabel className="font-bold text-sm">Balance Due</AppLabel>
              <div className="relative">
                <Input
                  className="h-7 text-right bg-white font-bold pr-10 border-slate-400"
                  value={balanceDue.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-900 font-black">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}
        </UicFieldGrid>
      </div>

      {isARInvoice && (
        <DownPaymentsToDrawModal
          open={isDownPaymentPickerOpen}
          onClose={() => setIsDownPaymentPickerOpen(false)}
          cardCode={customer?.CardCode}
          currency={currency}
          fetchOpenDownPayments={getOpenDownPaymentsToDraw}
          existingRows={downPaymentsToDraw}
          onConfirm={setDownPaymentsToDraw}
        />
      )}
    </>
  );
}
