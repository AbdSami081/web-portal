"use client"
import { useState } from "react";
import { toast } from "sonner";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { PurchaseDocumentLayout } from "@/components/purchase/PurchaseDocumentLayout";
import {PurchaseVendorHeader} from "@/components/purchase/PurchaseVendorHeader";
import { PurchaseItems } from "@/components/purchase/PurchaseItems";
import { PurchaseFooter } from "@/components/purchase/PurchaseFooter";
import { GoodsReturnFormData, GoodsReturnSchema } from "@/lib/schemas/purchaseVendorSchemas";
import { DocumentType } from "@/types/master/DocumentType";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { patchGoodsReturn,postGoodsReturn} from "@/api+/sap/purchase/purchaseService";
import { uploadAttachments } from "@/api+/sap/attachments/attachmentService";
import { buildPurchaseDocumentPayload, buildPurchaseDocumentPatchPayload } from "@/lib/sap/helpers/purchasePayloadHelper";
import { todayLocal } from "@/lib/date/todayLocal";

export default function GoodReturnPage() {
  const fieldAccess = usePurchaseDocument((s) => s.fieldAccess);

  const [defaultValues] = useState<GoodsReturnFormData>({
    CardCode:"",
    CardName: "",
    ContactPersonCode: "",
    DocDate: todayLocal(),
    DocDueDate: todayLocal(),
    TaxDate: todayLocal(),
    DocStatus: "bost_Open",
    Comments: "",
  });

  const handleSubmit = async (data: GoodsReturnFormData) => {
    const { lines, DocEntry, lastLoadedDocType, reset: resetStore, attachments } = usePurchaseDocument.getState();
    
    const newAttachments = attachments.filter(att => att.File);
    const existingAttachments = attachments.filter(att => !att.File);

    let uploadedAttachments: any[] = [];
    if (newAttachments.length > 0) {
      try {
        const filesToUpload = newAttachments.map(att => att.File as File);
        const uploadResults = await uploadAttachments(filesToUpload, "GoodsReturn");
        
        toast.success(`${uploadResults.length} attachments uploaded successfully`);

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

    const processedAttachments = [...existingAttachments, ...uploadedAttachments];
    
    const { discountPercent, freight, rounding, additionalExpenses, documentMode } = usePurchaseDocument.getState();

    if (DocEntry && Number(DocEntry) > 0 && lastLoadedDocType === DocumentType.GoodsReturn) {
      const payload = buildPurchaseDocumentPatchPayload({
        data,
        lines,
        discountPercent,
        freight,
        rounding,
        additionalExpenses,
        includeLines: false,
        documentMode,
      });

      if (processedAttachments.length > 0) {
        (payload as any).Attachments2_Lines = processedAttachments.map((att) => ({
          FileExtension: att.FileName.split('.').pop(),
          FileName: att.FileName.split('.').slice(0, -1).join('.'),
          SourcePath: att.SourcePath,
          FreeText: att.FreeText,
          CopyToTarget: att.CopyToTarget ? "tYES" : "tNO",
        }));
      }

      try {
        await patchGoodsReturn(Number(DocEntry), payload);
        const docNum = usePurchaseDocument.getState().DocNum;
        toast.success(`Goods Return #${docNum || DocEntry} updated successfully`);
      } catch (error) {
        const message = getSapErrorMessage(error);
        toast.error(message || "Failed to update Goods Return");
        throw error;
      }
      return;
    }

    const payload = buildPurchaseDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.GoodsReturn,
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
        UserID: "1",
        FreeText: att.FreeText,
        CopyToTarget: att.CopyToTarget ? "tYES" : "tNO",
      }));
    }

    try {
      const response = await postGoodsReturn(payload);
   
      if (response?.IsDraft) {
        toast.success("Goods Return submitted for approval.");
        return response;
      } else if (response?.DocEntry) {
        toast.success(`Goods Return #${response.DocNum} created successfully!`);
        return response;
      } else {
        throw new Error("Failed to create Goods Return");
      }
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to create Goods Return. Please try again.");
      throw error;
    }
  };

  const handleSaveDraft = async (data: GoodsReturnFormData) => {
    const { lines, DocEntry, lastLoadedDocType, discountPercent, freight, rounding, additionalExpenses, documentMode } = usePurchaseDocument.getState();

    const payload = buildPurchaseDocumentPayload({
      data,
      lines,
      docEntry: DocEntry,
      lastLoadedDocType,
      targetDocType: DocumentType.GoodsReturn,
      discountPercent,
      freight,
      rounding,
      additionalExpenses,
      documentMode,
      series: data.Series,
    });

    return await postGoodsReturn(payload, true);
  };

  return (
    <PurchaseDocumentLayout
      schema={GoodsReturnSchema}
      defaultValues={defaultValues}
      onSubmit={handleSubmit}
      onSaveDraft={handleSaveDraft}
      docType={DocumentType.GoodsReturn}
    >
      <div className="flex flex-col gap-6">
        <PurchaseVendorHeader docType={DocumentType.GoodsReturn} />
        <PurchaseItems />
        <PurchaseFooter />
      </div>
    </PurchaseDocumentLayout>
  );
}
