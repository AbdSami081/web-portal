"use client"
import { useState } from "react";
import { toast } from "sonner";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { PurchaseDocumentType } from "@/types/purchase/purchaseDocuments.type";
import { PurchaseDocumentLayout } from "@/components/purchase/PurchaseDocumentLayout";
import { PurchaseVendorHeader } from "@/components/purchase/PurchaseVendorHeader";
import { PurchaseItems } from "@/components/purchase/PurchaseItems";
import { PurchaseFooter } from "@/components/purchase/PurchaseFooter";
import { PurchaseRequestFormData, purchaseRequestSchema } from "@/lib/schemas/purchaseVendorSchemas";
import { DocumentType } from "@/types/master/DocumentType";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { postPurchaseRequest, patchPurchaseRequest } from "@/api+/sap/purchase/purchaseService";
import { uploadAttachments } from "@/api+/sap/attachments/attachmentService";
import { buildPurchaseDocumentPayload, buildPurchaseDocumentPatchPayload } from "@/lib/sap/helpers/purchasePayloadHelper";

import { useAuth } from "@/context/authContext";
import { todayLocal } from "@/lib/date/todayLocal";


export default function PurchaseRequestPage() {
  const loadFromDocument = usePurchaseDocument((state) => state.loadFromDocument);
  const fieldAccess = usePurchaseDocument((state) => state.fieldAccess);
  const { user } = useAuth();

  const [defaultValues] = useState<PurchaseRequestFormData>({
    Requester: user?.userName || user?.empId || "",
    RequesterName: user?.fullName || user?.userName || "",
    RequesterEmail: "",
    SendNotification: "tNO",
    CardCode: "",
    CardName: "",
    ContactPersonCode: "",
    NumAtCard: "",
    DocDate: todayLocal(),
    DocDueDate: todayLocal(),
    TaxDate: todayLocal(),
    RequiredDate: todayLocal(),
    DocumentLines: [],
    Freight: 0,
    Rounding: 0,
    DiscountPercent: 0,
    TaxTotal: 0,
    TotalBeforeDiscount: 0,
    DocTotal: 0,
    Comments: "",
    OwnerCode: 0,
    DocStatus: "bost_Open",
  });

  const handleSubmit = async (data: PurchaseRequestFormData) => {
    const { lines, freight, discountPercent, DocEntry, lastLoadedDocType, attachments, additionalExpenses, documentMode } = usePurchaseDocument.getState();

    if (lines.length === 0) {
      toast.error("Please add at least one item.");
      return;
    }

    const newAttachments = attachments.filter(att => att.File);
    const existingAttachments = attachments.filter(att => !att.File);
    let uploadedAttachments: any[] = [];

    if (newAttachments.length > 0) {
      try {
        const filesToUpload = newAttachments.map(att => att.File as File);
        const uploadResults = await uploadAttachments(filesToUpload, "PurchaseQuotation");
        toast.success(`${uploadResults.length} attachments uploaded successfully`);
        uploadedAttachments = newAttachments.map((att, index) => ({
          ...att,
          SourcePath: uploadResults[index].path,
        }));
      } catch (error) {
        toast.error("Failed to upload attachments");
        return;
      }
    }

    const processedAttachments = [...existingAttachments, ...uploadedAttachments];

    const rounding = 0;

    if (DocEntry && Number(DocEntry) > 0 && lastLoadedDocType === DocumentType.PurchaseRequests) {
      const patchPayload = buildPurchaseDocumentPatchPayload({
        data,
        lines,
        discountPercent,
        freight,
        rounding,
        additionalExpenses,
        documentMode,
      });

      if (processedAttachments.length > 0) {
        (patchPayload as any).Attachments2_Lines = processedAttachments.map((att) => ({
          FileExtension: att.FileName.split('.').pop(),
          FileName: att.FileName.split('.').slice(0, -1).join('.'),
          SourcePath: att.SourcePath,
          FreeText: att.FreeText,
          CopyToTarget: att.CopyToTarget ? "tYES" : "tNO",
        }));
      }

      try {
        await patchPurchaseRequest(Number(DocEntry), patchPayload);
        const docNum = usePurchaseDocument.getState().DocNum;
        toast.success(`Request #${docNum || DocEntry} updated successfully`);
      } catch (error) {
        const message = getSapErrorMessage(error);
        toast.error(message || "Failed to update request");
        throw error;
      }
      return;
    }

    const payload = buildPurchaseDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.PurchaseRequests,
      discountPercent,
      freight,
      rounding,
      additionalExpenses,
      documentMode,
      series: data.Series,
    });

    if (processedAttachments.length > 0) {
      (payload as any).Attachments2_Lines = processedAttachments.map((att) => ({
        FileExtension: att.FileName.split('.').pop(),
        FileName: att.FileName.split('.').slice(0, -1).join('.'),
        SourcePath: att.SourcePath,
        FreeText: att.FreeText,
      }));
    }

    try {
      console.log("Submitting Purchase Request with payload:", payload);
      const documentData = await postPurchaseRequest(payload);
      if (documentData?.IsDraft) {
        toast.success("Purchase request sent for approval.");
        return documentData;
      }
      if (!documentData?.DocEntry) throw new Error("Failed to create request");
      loadFromDocument(documentData, DocumentType.PurchaseRequests);
      toast.success(`Request #${documentData.DocNum} created successfully`);
      return documentData;
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to create quotation. Please try again.");
      throw error;
    }
  };

  const handleSaveDraft = async (data: PurchaseRequestFormData) => {
    const { lines, freight, discountPercent, DocEntry, lastLoadedDocType, additionalExpenses, documentMode } = usePurchaseDocument.getState();

    const payload = buildPurchaseDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.PurchaseRequests,
      discountPercent,
      freight,
      rounding: 0,
      additionalExpenses,
      documentMode,
      series: data.Series,
    });

    return await postPurchaseRequest(payload, true);
  };

  return (
    <PurchaseDocumentLayout
      schema={purchaseRequestSchema}
      defaultValues={defaultValues}
      onSubmit={handleSubmit}
      onSaveDraft={handleSaveDraft}
      docType={DocumentType.PurchaseRequests}
    >
      <div className="flex flex-col gap-6">
        <PurchaseVendorHeader docType={PurchaseDocumentType.PurchaseRequests} />
        <PurchaseItems />
        <PurchaseFooter />
      </div>
    </PurchaseDocumentLayout>
  );
}
