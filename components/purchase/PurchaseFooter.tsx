import { ui } from "@/lib/ui/classes";
import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { useFormContext, Controller } from "react-hook-form";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { usePurchaseDocConfig } from "./PurchaseDocumentLayout";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { sumFooterWTax } from "@/lib/sap/helpers/withholdingTaxEngine";
import { DocumentType } from "@/types/master/DocumentType";
import { DownPaymentsToDrawModal } from "@/modals/DownPaymentsToDrawModal";
import { getOpenDownPaymentsToDraw } from "@/api+/sap/purchase/purchaseService";
import { isPostedPurchaseDocType } from "@/lib/sap/helpers/postedDocumentHelper";
import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { UicFieldGrid, UicFieldSlot, UicEditModeExtraFields } from "@/components/ui-customization/UicFieldSlot";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { useUDFStore } from "@/stores/useUDFStore";
import { toDateInputValue, toTimeInputValue, isUdfFieldAllowed } from "@/components/shared/UDFSheet";

export function PurchaseFooter() {
  const { watch, register, setValue, control } = useFormContext();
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
    totalDownPayment = 0,
    downPaymentsToDraw,
    setDownPaymentsToDraw,
    paidToDate = 0,
  } = usePurchaseDocument();
  const hasFieldAccess = (f: string) => fieldAccess.includes(f);
  const { isFieldVisible: isUicVisible, hasFieldPosition, getFieldZone, getFieldCaption: getUicCaption, isFieldMandatory: isUicMandatory } = useUicConfig();
  const { enabled: uicEditing, fields: uicEditFields } = useUicEditContext();
  const footerUdfDefinitions = useUDFStore((state) => state.definitions[config.type]) || [];
  const footerKnownUdfKeys = new Set(footerUdfDefinitions.map((udf: any) => `U_${udf.Name}`));

  const [isDownPaymentPickerOpen, setIsDownPaymentPickerOpen] = useState(false);
  const balanceDue = Number(DocTotal) - Number(paidToDate);
  const isAPInvoice = (config.type as number) === DocumentType.APInvoice;
  const isInvoiceOrDownPaymentInvoice =
    (config.type as number) === DocumentType.APInvoice || (config.type as number) === DocumentType.APDownPaymentInvoice;

  const docStatus = watch("DocStatus");
  const cardCode = watch("CardCode");
  const docEntry = watch("DocEntry");
  const isLoadedDocument = docEntry && Number(docEntry) > 0;
  const isFooterDisabled = isLoadedDocument && docStatus === "bost_Close";
  // Posted, GL-affecting doc types (AP Invoice, AP Credit Memo, AP Down Payment Invoice,
  // Goods Return, GRPO) reject DiscountPercent on update regardless of DocStatus -
  // buildPurchaseDocumentPatchPayload already omits it for these types (includeLines:false,
  // see lib/sap/helpers/postedDocumentHelper.ts), but the Discount input stayed editable,
  // so edits looked saved and then silently reverted on reload. Lock just this field,
  // not the whole footer.
  const isDiscountLocked = isLoadedDocument && isPostedPurchaseDocType(config.type as number);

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

  return (
    <>
      <div className={`flex items-center gap-4 mt-10`}>
      </div>

      <div className="grid grid-cols-2 gap-20">
        <div className={`${ui.panel}`}>
          <div className="flex items-center gap-1">
            <AppLabel htmlFor="Comments">Remarks</AppLabel>
            <FmsFieldButton field="Comments" />
          </div>
          <Textarea
            id="Comments"
            className="h-24 min-h-24 max-h-24 field-sizing-fixed resize-none overflow-y-auto mt-4 max-w-95"
            {...register("Comments")}
            onChange={(e) => {
              setValue("Comments", e.target.value);
              setComments(e.target.value);
            }}
            onKeyDown={fmsKeyDown("Comments", triggerFMS)}
            placeholder="Enter remarks or comments..."
            disabled={docStatus === "bost_Close"}
          />

          {isAPInvoice && (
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

        <div className={`${ui.panel} flex flex-col [&>*]:border-b [&>*]:border-slate-200 [&>*]:pb-1 [&>*]:pt-1 [&>*:first-child]:pt-0 [&>*:last-child]:border-b-0 [&>*:last-child]:pb-0`}>
          {hasFieldAccess("TotalBeforeDiscount") && (
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
            <AppLabel>Total Before Discount</AppLabel>
            <div className="flex items-center gap-2">
              <Input
                className="h-8 flex-1 text-right bg-slate-100 border-slate-200"
                value={formatCurrency(TotalBeforeDiscount).replace(/[^\d.-]/g, '')}
                disabled={true}
                readOnly
              />
              <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("DiscountPercent") && (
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
                  disabled={isFooterDisabled || isDiscountLocked}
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
                disabled={isFooterDisabled || isDiscountLocked || config.isDownPayment}
              />
              <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("TotalFreight") && (
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
            <div className="flex items-center gap-1">
              <AppLabel>Freight</AppLabel>
            </div>
            <div className="flex items-center gap-2">
              <Input
                className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                value={formatCurrency(TotalFreight)}
                disabled={true}
                readOnly
              />
              <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("Rounding") && (
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
            <div className="flex items-center gap-2">
              <input type="checkbox" className="h-3 w-3" disabled={isFooterDisabled} />
              <AppLabel className="cursor-pointer">Rounding</AppLabel>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="any"
                className="h-7 flex-1 text-right bg-white border-slate-200"
                value={rounding}
                onChange={(e) => setRounding(Number(e.target.value))}
                disabled={isFooterDisabled}
              />
              <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("TaxTotal") && (
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
            <AppLabel>Tax</AppLabel>
            <div className="flex items-center gap-2">
              <Input
                className="h-7 flex-1 text-right bg-slate-100 border-slate-200"
                value={TaxTotal.toFixed(2)}
                disabled={true}
                readOnly
              />
              <span className="w-7 shrink-0 text-[10px] text-gray-500 font-bold">{currency}</span>
            </div>
          </div>
          )}

          {hasFieldAccess("DocTotal") && (
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
            <AppLabel className="font-bold text-sm">Total</AppLabel>
            <div className="flex items-center gap-2">
              <Input
                className="h-8 flex-1 text-right bg-white font-bold text-slate-900 border-slate-300"
                value={DocTotal.toFixed(2)}
                disabled={true}
                readOnly
              />
              <span className="w-7 shrink-0 text-[10px] text-slate-900 font-black">{currency}</span>
            </div>
          </div>
          )}

          {isWTaxUiEnabled && (!isInvoiceOrDownPaymentInvoice || hasFieldAccess("WTaxAmount")) && (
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

          {isAPInvoice && hasFieldAccess("TotalDownPayment") && (
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel>Total Down Payment</AppLabel>
              <div className="flex items-center gap-2">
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
          )}

          {isInvoiceOrDownPaymentInvoice && hasFieldAccess("AppliedAmount") && (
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
          )}

          {isInvoiceOrDownPaymentInvoice && hasFieldAccess("BalanceDue") && (
            <div className="grid grid-cols-[0.8fr_1.2fr] gap-2 items-center">
              <AppLabel className="font-bold text-sm">Balance Due</AppLabel>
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
          )}
        </div>
      </div>

      {/* UDF fields placed via "Add to Footer" (components/shared/UDFSheet.tsx) - mirrors
          PurchaseVendorHeader.tsx's own UDF loop but filtered to zone "Footer", so a field
          added to the header never shows up here too, and vice versa. */}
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

      {isAPInvoice && (
        <DownPaymentsToDrawModal
          open={isDownPaymentPickerOpen}
          onClose={() => setIsDownPaymentPickerOpen(false)}
          cardCode={cardCode}
          currency={currency}
          fetchOpenDownPayments={getOpenDownPaymentsToDraw}
          existingRows={downPaymentsToDraw}
          onConfirm={setDownPaymentsToDraw}
        />
      )}
    </>
  );
}
