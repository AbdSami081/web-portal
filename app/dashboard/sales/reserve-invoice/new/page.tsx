"use client"
import DocumentFooter from "@/components/sales/shared/DocumentFooter";
import { DocumentHeader } from "@/components/sales/shared/DocumentHeader";
import { DocumentItems } from "@/components/sales/shared/DocumentItems";
import { SalesDocumentLayout } from "@/components/sales/shared/SalesDocumentLayout";

import {
  QuotationFormData,
  quotationSchema,
} from "@/lib/schemas/quotationSchema";
import { useSalesDocument } from "@/stores/sales/useSalesDocument";
import { postARReserveInvoice, patchARReserveInvoice } from "@/api+/sap/sales/salesService";
import { toast } from "sonner";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { uploadAndPatchAttachments } from "@/api+/sap/attachments/attachmentService";
import { buildSalesDocumentPayload, buildSalesDocumentPatchPayload } from "@/lib/sap/helpers/salesPayloadHelper";
import { DocumentType } from "@/types/master/DocumentType";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { validateWithholdingTax } from "@/lib/sap/helpers/withholdingTaxEngine";

export default function ReserveInvoicePage() {
  const documentMode = useSalesDocument((s) => s.documentMode);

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
    const { lines, DocEntry, lastLoadedDocType, attachments, discountPercent, freight, additionalExpenses, salesPersonCode, downPaymentsToDraw } = useSalesDocument.getState();

    const wtaxRows = useWithholdingTaxStore.getState().rows;
    if (wtaxRows.length > 0) {
      const maxBaseAmount = Math.max(...wtaxRows.map((r) => r.BaseAmount), 0);
      const wtaxError = validateWithholdingTax(wtaxRows, maxBaseAmount);
      if (wtaxError) {
        toast.error(wtaxError);
        return;
      }
    }

    if (DocEntry && Number(DocEntry) > 0 && lastLoadedDocType === DocumentType.ARReserveInvoice) {
      const payload = buildSalesDocumentPatchPayload({
        data,
        lines,
        discountPercent,
        freight,
        additionalExpenses,
        salesPersonCode,
        includeLines: false,
        targetDocType: DocumentType.ARReserveInvoice,
        isReserveInvoice: true,
        documentMode,
      });

      try {
        await patchARReserveInvoice(Number(DocEntry), payload);
        if (attachments.length > 0) {
          const attachmentResult = await uploadAndPatchAttachments(
            attachments,
            "ReserveInvoice",
            Number(DocEntry),
            patchARReserveInvoice
          );

          if (attachmentResult.uploadedCount > 0) {
            toast.success(`${attachmentResult.uploadedCount} attachments uploaded successfully`);
          }
        }
        const docNum = useSalesDocument.getState().DocNum;
        toast.success(`A/R Reserve Invoice #${docNum || DocEntry} updated successfully`);
      } catch (error) {
        toast.error("Failed to update A/R Reserve Invoice");
      }
      return;
    }

    const payload = buildSalesDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.ARReserveInvoice,
      isReserveInvoice: true,
      discountPercent,
      freight,
      additionalExpenses,
      salesPersonCode,
      documentMode,
      series: data.Series,
      downPaymentsToDraw,
    });

    try {
      const response = await postARReserveInvoice(payload);
      if (response?.DocEntry || response?.IsDraft) {
        if (attachments.length > 0 && !response?.IsDraft) {
          const attachmentResult = await uploadAndPatchAttachments(
            attachments,
            "ReserveInvoice",
            Number(response.DocEntry),
            patchARReserveInvoice
          );

          if (attachmentResult.uploadedCount > 0) {
            toast.success(`${attachmentResult.uploadedCount} attachments uploaded successfully`);
          }
        }
        if (response?.IsDraft) {
          toast.success("A/R Reserve Invoice submitted for approval.");
        } else {
          toast.success(`A/R Reserve Invoice #${response.DocNum} created successfully!`);
        }
        return response;
      } else {
        throw new Error("Failed to create A/R Reserve Invoice");
      }
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to create A/R Reserve Invoice. Please try again.");
      throw error;
    }
  };

  const handleSaveDraft = async (data: QuotationFormData) => {
    const { lines, DocEntry, lastLoadedDocType, discountPercent, freight, additionalExpenses, salesPersonCode, downPaymentsToDraw } = useSalesDocument.getState();

    const payload = buildSalesDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.ARReserveInvoice,
      isReserveInvoice: true,
      discountPercent,
      freight,
      additionalExpenses,
      salesPersonCode,
      documentMode,
      series: data.Series,
      downPaymentsToDraw,
    });

    return await postARReserveInvoice(payload, true);
  };

  return (
    <SalesDocumentLayout
      schema={quotationSchema}
      defaultValues={defaultValues}
      onSubmit={handleSubmit}
      onSaveDraft={handleSaveDraft}
      docType={DocumentType.ARReserveInvoice}
    >
      <DocumentHeader />
      <DocumentItems />
      <DocumentFooter />
    </SalesDocumentLayout>
  );
}
