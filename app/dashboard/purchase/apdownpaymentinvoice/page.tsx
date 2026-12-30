"use client";
import { uploadAttachments } from "@/api+/sap/attachments/attachmentService";
import {
  patchAPDownPaymentInvoice,
  postAPDownPaymentInvoice,
} from "@/api+/sap/purchase/purchaseService";
import { PurchaseDocumentLayout } from "@/components/purchase/PurchaseDocumentLayout";
import { PurchaseFooter } from "@/components/purchase/PurchaseFooter";
import { PurchaseItems } from "@/components/purchase/PurchaseItems";
import { PurchaseVendorHeader } from "@/components/purchase/PurchaseVendorHeader";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { applyDistributionFields } from "@/lib/sap/helpers/distributionHelper";
import {
  APDownPaymentInoviceFormData,
  APDownPaymentInvoiceSchema,
} from "@/lib/schemas/purchaseVendorSchemas";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { DocumentType } from "@/types/master/DocumentType";
import { useState } from "react";
import { toast } from "sonner";
import { useWithholdingTaxStore } from "@/stores/shared/useWithholdingTaxStore";
import { validateWithholdingTax } from "@/lib/sap/helpers/withholdingTaxEngine";
import { todayLocal } from "@/lib/date/todayLocal";

export default function APDownPaymentInvoicePage() {
  const fieldAccess = usePurchaseDocument((s) => s.fieldAccess);
  const today = todayLocal();
  const [defaultValues] = useState<APDownPaymentInoviceFormData>({
    CardName: "",
    CardCode: "",
    NumAtCard: "",
    ContactPersonCode: "",
    DocDate: today,
    DocDueDate: today,
    TaxDate: today,
    DocStatus: "bost_Open",
    Comments: "",
  });
  const handleSubmit = async (data: APDownPaymentInoviceFormData) => {
    const {
      lines,
      DocEntry,
      lastLoadedDocType,
      reset: resetStore,
      attachments,
      discountPercent,
      documentMode,
    } = usePurchaseDocument.getState();

    const wtaxRows = useWithholdingTaxStore.getState().rows;
    if (wtaxRows.length > 0) {
      const maxBaseAmount = Math.max(...wtaxRows.map((r) => r.BaseAmount), 0);
      const err = validateWithholdingTax(wtaxRows, maxBaseAmount);
      if (err) {
        toast.error(err);
        return;
      }
    }

    const newAttachments = attachments.filter((att) => att.File);
    const existingAttachments = attachments.filter((att) => !att.File);

    let uploadedAttachments: any[] = [];
    if (newAttachments.length > 0) {
      try {
        const filesToUpload = newAttachments.map((att) => att.File as File);
        const uploadResults = await uploadAttachments(
          filesToUpload,
          "APDownPaymentInvoice",
        );

        toast.success(
          `${uploadResults.length} attachments uploaded successfully`,
        );

        uploadedAttachments = newAttachments.map((att, index) => ({
          ...att,
          SourcePath: uploadResults[index].path,
        }));
      } catch (error) {
        console.error("Failed to upload attachments", error);
        toast.error("Failed to upload attachments");
        return;
      }
    }

    const processedAttachments = [
      ...existingAttachments,
      ...uploadedAttachments,
    ];

    const { discountPercent: _dp, Series: seriesValue, ...headerData } = data as Record<string, any>;
    const payload = {
      ...headerData,
      DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
      DownPaymentType: "dptInvoice",
      DownPaymentPercentage: Number(discountPercent) || 0,
      DocumentLines: lines.map((line) => {
        const lineData: any =
          documentMode === "service"
            ? {
                AccountCode: line.AccountCode || "",
                AccountName: line.AccountName || "",
                ItemDescription: line.Description || "",
                UnitPrice: Number(line.LineTotal) || 0,
                LineTotal: Number(line.LineTotal) || 0,
                DiscountPercent: Number(line.DiscountPercent) || 0,
                VatGroup: line.TaxCode || "",
              }
            : { ...line };
        lineData.ItemType = documentMode === "service" ? "dit_Service" : "dit_Item";
        applyDistributionFields(line, lineData);

        if (
          DocEntry &&
          Number(DocEntry) > 0 &&
          lastLoadedDocType &&
          lastLoadedDocType !== DocumentType.APDownPaymentInvoice
        ) {
          lineData.BaseType = lastLoadedDocType;
          lineData.BaseEntry = DocEntry;
          lineData.BaseLine = line.LineNum;
        } else if (!(DocEntry && Number(DocEntry) > 0)) {
          lineData.BaseType = -1;
          lineData.BaseEntry = null;
          lineData.BaseLine = null;
        }
        return lineData;
      }),
      Attachments2_Lines: processedAttachments.map((att) => ({
        FileExtension: att.FileName.split(".").pop(),
        FileName: att.FileName.split(".").slice(0, -1).join("."),
        SourcePath: att.SourcePath,
        UserID: "1",
        FreeText: att.FreeText,
        CopyToTarget: att.CopyToTarget ? "tYES" : "tNO",
      })),
      WithholdingTaxDataCollection: wtaxRows.map((r) => ({
        WTCode: r.WTCode,
        TaxableAmount: r.TaxableAmount,
        WTAmount: r.WTAmount,
      })),
    };

    console.log(
      "Final AP Down Payment Invoice Payload:",
      JSON.stringify(payload, null, 2),
    );

    if (
      DocEntry &&
      Number(DocEntry) > 0 &&
      lastLoadedDocType === DocumentType.APDownPaymentInvoice
    ) {
      try {
        await patchAPDownPaymentInvoice(Number(DocEntry), payload);
        const docNum = usePurchaseDocument.getState().DocNum;
        toast.success(
          `APDownPaymentInvoice #${docNum || DocEntry} updated successfully`,
        );
      } catch (error) {
        const message = getSapErrorMessage(error);
        toast.error(message || "Failed to update AP Down Payment Invoice");
        throw error;
      }
      return;
    }

    try {
      const response = await postAPDownPaymentInvoice({
        ...payload,
        ...(Number(seriesValue) > 0 && { Series: Number(seriesValue) }),
      });
      if (response?.IsDraft) {
        toast.success("AP Down Payment Invoice submitted for approval.");
        return response;
      } else if (response?.DocEntry) {
        toast.success(
          `AP Down Payment Invoice #${response.DocNum} created successfully!`,
        );
        return response;
      } else {
        throw new Error("Failed to create AP Down Payment Invoice");
      }
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(
        message ||
          "Failed to create AP Down Payment Invoice. Please try again.",
      );
      throw error;
    }
  };

  const handleSaveDraft = async (data: APDownPaymentInoviceFormData) => {
    const { lines, DocEntry, lastLoadedDocType, discountPercent, documentMode } = usePurchaseDocument.getState();
    const wtaxRows = useWithholdingTaxStore.getState().rows;
    const { discountPercent: _dp, Series: seriesValue, ...headerData } = data as Record<string, any>;

    const payload = {
      ...headerData,
      DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
      DownPaymentType: "dptInvoice",
      DownPaymentPercentage: Number(discountPercent) || 0,
      DocumentLines: lines.map((line) => {
        const lineData: any =
          documentMode === "service"
            ? {
                AccountCode: line.AccountCode || "",
                AccountName: line.AccountName || "",
                ItemDescription: line.Description || "",
                UnitPrice: Number(line.LineTotal) || 0,
                LineTotal: Number(line.LineTotal) || 0,
                DiscountPercent: Number(line.DiscountPercent) || 0,
                VatGroup: line.TaxCode || "",
              }
            : { ...line };
        lineData.ItemType = documentMode === "service" ? "dit_Service" : "dit_Item";
        applyDistributionFields(line, lineData);

        if (
          DocEntry &&
          Number(DocEntry) > 0 &&
          lastLoadedDocType &&
          lastLoadedDocType !== DocumentType.APDownPaymentInvoice
        ) {
          lineData.BaseType = lastLoadedDocType;
          lineData.BaseEntry = DocEntry;
          lineData.BaseLine = line.LineNum;
        } else if (!(DocEntry && Number(DocEntry) > 0)) {
          lineData.BaseType = -1;
          lineData.BaseEntry = null;
          lineData.BaseLine = null;
        }
        return lineData;
      }),
      WithholdingTaxDataCollection: wtaxRows.map((r) => ({
        WTCode: r.WTCode,
        TaxableAmount: r.TaxableAmount,
        WTAmount: r.WTAmount,
      })),
      ...(Number(seriesValue) > 0 && { Series: Number(seriesValue) }),
    };

    return await postAPDownPaymentInvoice(payload, true);
  };

  return (
    <>
      <PurchaseDocumentLayout
        schema={APDownPaymentInvoiceSchema}
        defaultValues={defaultValues}
        onSubmit={handleSubmit}
        onSaveDraft={handleSaveDraft}
        docType={DocumentType.APDownPaymentInvoice}
      >
        <div className="flex flex-col gap-6">
          <PurchaseVendorHeader docType={DocumentType.APDownPaymentInvoice} />
          <PurchaseItems />
            <PurchaseFooter />
        </div>
      </PurchaseDocumentLayout>
    </>
  );
}
