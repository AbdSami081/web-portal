import { ui } from "@/lib/ui/classes";
import React from "react";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { useSalesDocConfig } from "./SalesDocumentLayout";
import { useFormContext, Controller } from "react-hook-form";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { DocumentType } from "@/types/master/DocumentType";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { sumFooterWTax } from "@/lib/sap/helpers/withholdingTaxEngine";
import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { UicFieldGrid, UicFieldSlot, UicEditModeExtraFields } from "@/components/ui-customization/UicFieldSlot";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { UIC_SALES_HEADER_DEFAULT_ORDER } from "@/lib/config/uiCustomization/salesFieldMap";
import { useState } from "react";
import { DownPaymentsToDrawModal } from "@/modals/DownPaymentsToDrawModal";
import { getOpenDownPaymentsToDraw } from "@/api+/sap/sales/salesService";
import { isPostedSalesDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import { useUDFStore } from "@/stores/useUDFStore";
import { toDateInputValue, toTimeInputValue, isUdfFieldAllowed } from "@/components/shared/UDFSheet";

export default function DocumentFooter() {
  const { watch, register, setValue, control } = useFormContext();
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

  const { isFieldVisible: isUicVisible, hasFieldPosition, getFieldZone, getFieldCaption: getUicCaption, isFieldMandatory: isUicMandatory } = useUicConfig();
  const { enabled: uicEditing, fields: uicEditFields } = useUicEditContext();
  const footerUdfDefinitions = useUDFStore((state) => state.definitions[config.type]) || [];
  const footerKnownUdfKeys = new Set(footerUdfDefinitions.map((udf: any) => `U_${udf.Name}`));

  const isFieldVisible = (fieldName: string) => {
    return fieldAccess.includes(fieldName) && getFieldSettings(config.type, "headerFieds", fieldName).visible !== false && isUicVisible(fieldName);
  };

  const isARInvoice = config.type === DocumentType.ARInvoice;
  const isInvoiceOrDownPaymentInvoice = config.type === DocumentType.ARInvoice || config.type === DocumentType.DownPaymentInvoice;

  const docStatus = watch("DocStatus");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";
  // Posted, GL-affecting doc types (AR Invoice, Delivery, Sales Return, Credit Memo,
  // Down Payment Invoice...) reject DiscountPercent on update regardless of DocStatus -
  // buildSalesDocumentPatchPayload already omits it for these types (includeLines:false,
  // see lib/sap/helpers/postedDocumentHelper.ts), but the Discount input stayed editable,
  // so edits looked saved and then silently reverted on reload. Lock just this field,
  // not the whole footer (SalesPersonCode etc. are still sent on patch and stay editable).
  const isDiscountLocked = isLoadedDocument && isPostedSalesDocType(config.type);

  const commentsField = register("Comments");
  const { triggerFMS } = useFmsContext();

  return (
    <>
      <div className={`flex items-center gap-4 mt-10`}>
      </div>

      <div className="grid grid-cols-2 gap-20">
        <UicFieldGrid variant="stack" className={`${ui.panel} flex flex-col`}>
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
            className="h-24 min-h-24 max-h-24 field-sizing-fixed resize-none overflow-y-auto mt-4 max-w-95"
            {...commentsField}
            onChange={(e) => {
              setValue("Comments", e.target.value, { shouldDirty: true });
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={docStatus === "bost_Close"}
          />

          {isARInvoice && (
            <>
              <AppLabel htmlFor="JournalMemo" className="mt-4 block">Journal Remarks</AppLabel>
              <Textarea
                id="JournalMemo"
                className="h-24 min-h-24 max-h-24 field-sizing-fixed resize-none overflow-y-auto mt-4 max-w-95"
                {...register("JournalMemo")}
                placeholder="Enter journal remarks..."
                disabled={docStatus === "bost_Close"}
              />
            </>
          )}
          </div>
          </UicFieldSlot>
          )}
        </UicFieldGrid>

        <UicFieldGrid
          variant="stack"
          className={`${ui.panel} flex flex-col [&>*]:border-b [&>*]:border-slate-200 [&>*]:pb-1 [&>*]:pt-1 [&>*:first-child]:pt-0 [&>*:last-child]:border-b-0 [&>*:last-child]:pb-0`}
        >
          {isFieldVisible("TotalBeforeDiscount") && (
            <UicFieldSlot fieldKey="TotalBeforeDiscount" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalBeforeDiscount}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>Total Before Discounts</AppLabel>
              <div className="flex items-center gap-2">
                 <Input
                  data-fms-field="TotalBeforeDiscount"
                  className="h-8 flex-1 text-right bg-slate-100 border-slate-200"
                  value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
                  disabled={true}
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("DiscountPercent") && (
            <UicFieldSlot fieldKey="DiscountPercent" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DiscountPercent}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>{config.isDownPayment ? "DPM" : "Discount"}</AppLabel>
              <div className="flex gap-2 items-center">
                <div className="relative flex-[1.2]">
                  <Input
                    data-fms-field={config.isDownPayment ? "DownPaymentPercentage" : "DiscountPercent"}
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    className="h-7 text-right pr-5 bg-white border-slate-200"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    disabled={isFooterDisabled || isDiscountLocked || !isFieldEnabled("DiscountPercent")}
                  />
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
                </div>
                <Input
                  data-fms-field={config.isDownPayment ? "DownPaymentAmount" : "DiscountSum"}
                  type="number"
                  step="any"
                  className="h-7 flex-[2] text-right bg-white border-slate-200"
                  value={
                    config.isDownPayment
                      ? ((Number(TotalBeforeDiscount) * Number(discountPercent)) / 100).toFixed(2)
                      : discSum.toFixed(2)
                  }
                  onChange={(e) => setDiscountSum(Number(e.target.value))}
                  readOnly={config.isDownPayment}
                  disabled={isFooterDisabled || isDiscountLocked || !isFieldEnabled("DiscountSum") || config.isDownPayment}
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("TotalFreight") && (
            <UicFieldSlot fieldKey="TotalFreight" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalFreight}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <div className="flex items-center gap-1">
                <AppLabel>Freight</AppLabel>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  data-fms-field="TotalFreight"
                  className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                  value={TotalFreight.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("Rounding") && (
            <UicFieldSlot fieldKey="Rounding" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.Rounding}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <div className="flex items-center gap-2">
                <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled || !isFieldEnabled("Rounding")} />
                <AppLabel className="cursor-pointer">Rounding</AppLabel>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  data-fms-field="Rounding"
                  type="number"
                  step="any"
                  className="h-7 flex-1 text-right bg-white border-slate-200"
                  value={rounding}
                  onChange={(e) => setRounding(Number(e.target.value))}
                  disabled={
                    isFooterDisabled || !isFieldEnabled("RoundingValue")
                  }
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("TaxTotal") && (
            <UicFieldSlot fieldKey="TaxTotal" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TaxTotal}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>Tax</AppLabel>
              <div className="flex items-center gap-2">
                <Input
                  data-fms-field="TaxTotal"
                  className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                  value={TaxTotal.toFixed(2)}
                  disabled={true}
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isFieldVisible("DocTotal") && (
            <UicFieldSlot fieldKey="DocTotal" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.DocTotal}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel className="font-semibold text-slate-900">Total</AppLabel>
              <div className="flex items-center gap-2">
                <Input
                  data-fms-field="DocTotal"
                  className="h-8 flex-1 text-right bg-white font-bold text-slate-900 border-slate-300"
                  value={DocTotal.toFixed(2)}
                  disabled={isFooterDisabled || !isFieldEnabled("DocTotal")}
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-slate-900 font-black">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isWTaxUiEnabled && (!isInvoiceOrDownPaymentInvoice || isFieldVisible("WTaxAmount")) && (
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>WTax Amount</AppLabel>
              <div className="flex items-center gap-2">
                <Input
                  className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                  value={wtaxFooterAmount.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
          )}

          {isARInvoice && isFieldVisible("TotalDownPayment") && (
            <UicFieldSlot fieldKey="TotalDownPayment" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.TotalDownPayment}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>Total Down Payment</AppLabel>
              <div className="flex gap-2 items-center">
                <Input
                  className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                  value={totalDownPayment.toFixed(2)}
                  disabled
                  readOnly
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 px-0 shrink-0"
                  disabled={isFooterDisabled}
                  onClick={() => setIsDownPaymentPickerOpen(true)}
                >
                  ...
                </Button>
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isInvoiceOrDownPaymentInvoice && isFieldVisible("AppliedAmount") && (
            <UicFieldSlot fieldKey="AppliedAmount" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.AppliedAmount}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>Applied Amount</AppLabel>
              <div className="flex items-center gap-2">
                <Input
                  className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                  value={paidToDate.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}

          {isInvoiceOrDownPaymentInvoice && isFieldVisible("BalanceDue") && (
            <UicFieldSlot fieldKey="BalanceDue" defaultOrder={UIC_SALES_HEADER_DEFAULT_ORDER.BalanceDue}>
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel className="font-semibold text-slate-900">Balance Due</AppLabel>
              <div className="flex items-center gap-2">
                <Input
                  className="h-8 flex-1 text-right bg-white font-bold text-slate-900 border-slate-300"
                  value={balanceDue.toFixed(2)}
                  disabled
                  readOnly
                />
                <span className="w-7 shrink-0 text-[10px] text-slate-900 font-black">{currency}</span>
              </div>
            </div>
            </UicFieldSlot>
          )}
        </UicFieldGrid>
      </div>

      {/* UDF fields placed via "Add to Footer" (components/shared/UDFSheet.tsx) - mirrors
          the header's own UDF loop (DocumentHeader.tsx) but filtered to zone "Footer", so a
          field added to the header never shows up here too, and vice versa. */}
      <UicFieldGrid variant="stack" className="mt-4 flex flex-col gap-3">
        {footerUdfDefinitions.map((udf: any) => {
          const fieldKey = `U_${udf.Name}`;
          const isPlaced = uicEditing
            ? !!uicEditFields[fieldKey] && uicEditFields[fieldKey].zone === "Footer"
            : hasFieldPosition(fieldKey) && getFieldZone(fieldKey) === "Footer";
          if (!isPlaced || !isUdfFieldAllowed(fieldKey, fieldAccess) || !isUicVisible(fieldKey)) return null;

          const label = (
            <AppLabel className="w-28 shrink-0">
              {getUicCaption(fieldKey, udf.Description || fieldKey)}
              {isUicMandatory(fieldKey) && <span className="text-rose-500 ml-0.5">*</span>}
            </AppLabel>
          );

          let control_: React.ReactNode;
          if (udf.SubType === "st_Checkbox") {
            control_ = (
              <Controller
                control={control}
                name={fieldKey}
                render={({ field }) => (
                  <Checkbox
                    checked={field.value === "Y" || field.value === "tYES" || field.value === true}
                    onCheckedChange={(checked) => field.onChange(checked ? "Y" : "N")}
                    disabled={isFooterDisabled}
                  />
                )}
              />
            );
          } else if (udf.ValidValuesMD && udf.ValidValuesMD.length > 0) {
            control_ = (
              <Controller
                control={control}
                name={fieldKey}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={(field.value as string) || ""} disabled={isFooterDisabled}>
                    <SelectTrigger className="h-8 w-48">
                      <SelectValue placeholder={`Select ${udf.Description}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {udf.ValidValuesMD.map((vv: any) => (
                        <SelectItem key={vv.Value} value={vv.Value}>
                          {vv.Description}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            );
          } else if (udf.Type === "db_Date" && udf.SubType === "st_Time") {
            control_ = (
              <Controller
                control={control}
                name={fieldKey}
                render={({ field }) => (
                  <Input
                    type="time"
                    value={toTimeInputValue(field.value)}
                    onChange={(e) => field.onChange(e.target.value)}
                    className="h-8 w-48"
                    disabled={isFooterDisabled}
                  />
                )}
              />
            );
          } else if (udf.Type === "db_Date") {
            control_ = (
              <Controller
                control={control}
                name={fieldKey}
                render={({ field }) => (
                  <Input
                    type="date"
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(e.target.value)}
                    className="h-8 w-48"
                    disabled={isFooterDisabled}
                  />
                )}
              />
            );
          } else {
            const isNumeric = udf.Type === "db_Numeric" || udf.Type === "db_Float";
            control_ = (
              <Input
                type={isNumeric ? "number" : "text"}
                {...register(fieldKey)}
                className="h-8 w-48"
                placeholder={udf.Description || fieldKey}
                disabled={isFooterDisabled}
              />
            );
          }

          return (
            <UicFieldSlot key={fieldKey} fieldKey={fieldKey} defaultOrder={999 + (udf.FieldID || 0)}>
              <div className="flex items-center w-full gap-3">
                {label}
                {control_}
              </div>
            </UicFieldSlot>
          );
        })}

        <UicEditModeExtraFields knownUdfKeys={footerKnownUdfKeys} zone="Footer" />
      </UicFieldGrid>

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
