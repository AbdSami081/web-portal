"use client";

import DocumentFooter from "@/components/sales/shared/DocumentFooter";
import { DocumentHeader } from "@/components/sales/shared/DocumentHeader";
import { DocumentItems } from "@/components/sales/shared/DocumentItems";
import { SalesDocumentLayout } from "@/components/sales/shared/SalesDocumentLayout";
import { QuotationFormData, quotationSchema } from "@/lib/schemas/quotationSchema";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { postARDownPayment, patchARDownPayment } from "@/api+/sap/sales/salesService";
import { toast } from "sonner";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { buildSalesDocumentPayload, buildSalesDocumentPatchPayload } from "@/lib/sap/helpers/salesPayloadHelper";
import { DocumentType } from "@/types/master/DocumentType";
import { uploadAndPatchAttachments } from "@/api+/sap/attachments/attachmentService";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { validateWithholdingTax } from "@/lib/sap/helpers/withholdingTaxEngine";

export default function ARDownPaymentInvoicePage() {
  const defaultValues: QuotationFormData = {
    CardCode: "",
    CardName: "",
    DocDate: new Date().toISOString().split("T")[0],
    DocDueDate: new Date().toISOString().split("T")[0],
    DiscountPercent: 0,
    Freight: 0,
    Rounding: 0,
    Comments: "",
    TotalBeforeDiscount: 0,
    TaxTotal: 0,
    DocTotal: 0,
    TaxDate: "",
    NumAtCard: "",
    DocumentLines: [],
  };

  const handleSubmit = async (data: QuotationFormData) => {
    const { lines, DocEntry, lastLoadedDocType, attachments, discountPercent, freight, additionalExpenses, salesPersonCode, documentMode } = useSalesDocument.getState();

    const wtaxRows = useWithholdingTaxStore.getState().rows;
    if (wtaxRows.length > 0) {
      const maxBaseAmount = Math.max(...wtaxRows.map((r) => r.BaseAmount), 0);
      const wtaxError = validateWithholdingTax(wtaxRows, maxBaseAmount);
      if (wtaxError) {
        toast.error(wtaxError);
        return;
      }
    }

    if (DocEntry && Number(DocEntry) > 0 && lastLoadedDocType === DocumentType.DownPaymentInvoice) {
      const patchPayload = buildSalesDocumentPatchPayload({
        data,
        lines,
        discountPercent,
        freight,
        additionalExpenses,
        salesPersonCode,
        documentMode,
        downPaymentType: "dptInvoice",
        includeLines: false,
      });

      try {
        await patchARDownPayment(Number(DocEntry), patchPayload);
        if (attachments.length > 0) {
          const attachmentResult = await uploadAndPatchAttachments(
            attachments,
            "DownPaymentInvoice",
            Number(DocEntry),
            patchARDownPayment
          );

          if (attachmentResult.uploadedCount > 0) {
            toast.success(`${attachmentResult.uploadedCount} attachments uploaded successfully`);
          }
        }
        const docNum = useSalesDocument.getState().DocNum;
        toast.success(`A/R Down Payment Invoice #${docNum || DocEntry} updated successfully`);
      } catch (error) {
        const message = getSapErrorMessage(error);
        toast.error(message || "Failed to update A/R Down Payment Invoice");
        throw error;
      }
      return;
    }

    const payload = buildSalesDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.DownPaymentInvoice,
      discountPercent,
      freight,
      additionalExpenses,
      salesPersonCode,
      documentMode,
      downPaymentType: "dptInvoice",
      series: data.Series,
    });

    try {
      const response = await postARDownPayment(payload);
      if (response?.DocEntry || response?.IsDraft) {
        if (attachments.length > 0 && !response?.IsDraft) {
          const attachmentResult = await uploadAndPatchAttachments(
            attachments,
            "DownPaymentInvoice",
            Number(response.DocEntry),
            patchARDownPayment
          );

          if (attachmentResult.uploadedCount > 0) {
            toast.success(`${attachmentResult.uploadedCount} attachments uploaded successfully`);
          }
        }
        if (response?.IsDraft) {
          toast.success("A/R Down Payment Invoice submitted for approval.");
        } else {
          toast.success(`A/R Down Payment Invoice #${response.DocNum} created successfully!`);
        }
        return response;
      } else {
        throw new Error("Failed to create A/R Down Payment Invoice");
      }
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to create A/R Down Payment Invoice. Please try again.");
      throw error;
    }
  };

  const handleSaveDraft = async (data: QuotationFormData) => {
    const { lines, DocEntry, lastLoadedDocType, discountPercent, freight, additionalExpenses, salesPersonCode, documentMode } = useSalesDocument.getState();

    const payload = buildSalesDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.DownPaymentInvoice,
      discountPercent,
      freight,
      additionalExpenses,
      salesPersonCode,
      documentMode,
      downPaymentType: "dptInvoice",
      series: data.Series,
    });

    return await postARDownPayment(payload, true);
  };

  return (
    <SalesDocumentLayout
      schema={quotationSchema}
      defaultValues={defaultValues}
      onSubmit={handleSubmit}
      onSaveDraft={handleSaveDraft}
      docType={DocumentType.DownPaymentInvoice}
    >
      <DocumentHeader />
      <DocumentItems />
      <DocumentFooter />
    </SalesDocumentLayout>
  );
}
