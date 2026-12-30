"use client"
import { useState } from "react";
import { toast } from "sonner";
import { usePurchaseDocument } from "@/stores/purchase/usePurchaseDocument";
import { PurchaseDocumentLayout } from "@/components/purchase/PurchaseDocumentLayout";
import { PurchaseVendorHeader } from "@/components/purchase/PurchaseVendorHeader";
import { PurchaseItems } from "@/components/purchase/PurchaseItems";
import { PurchaseFooter } from "@/components/purchase/PurchaseFooter";
import { GoodsReturnRequestSchema, GoodsReturnRequestFormData } from "@/lib/schemas/purchaseVendorSchemas";
import { DocumentType } from "@/types/master/DocumentType";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { patchGoodsReturnRequest , postGoodsReturnRequest } from "@/api+/sap/purchase/purchaseService";
import { uploadAttachments } from "@/api+/sap/attachments/attachmentService";
import { applyDistributionFields } from "@/lib/sap/helpers/distributionHelper";
import { todayLocal } from "@/lib/date/todayLocal";

// SAP's Good Return Request (OPRR) object rejects a Service-type document
// ("Invalid value [OPRR.DocType]" confirmed live) - same restriction as sales
// Return Request (see lib/sap/helpers/salesPayloadHelper.ts). Force Items mode
// regardless of what the store currently holds; the UI toggle is also hidden
// for this doc type in PurchaseItems.tsx - this is the payload-level backstop.
function forceItemsForGoodsReturnRequest(mode: "items" | "service"): "items" | "service" {
  return mode === "service" ? "items" : mode;
}

export default function GoodsReturnRequestPage() {
  const fieldAccess = usePurchaseDocument((s) => s.fieldAccess);

  const [defaultValues] = useState<GoodsReturnRequestFormData>({
    CardCode: "",
    CardName: "",
    ContactPersonCode: "",
    NumAtCard: "",
    DocDate: todayLocal(),
    DocDueDate: todayLocal(),
    TaxDate: todayLocal(),
    DocStatus: "bost_Open",
    Comments: "",
    DocNum: 0,
    DocEntry: 0,
  });

  const handleSubmit = async (data: GoodsReturnRequestFormData) => {
    const { lines, DocEntry, lastLoadedDocType, reset: resetStore, attachments, documentMode: storedDocumentMode, discountPercent } = usePurchaseDocument.getState();
    const documentMode = forceItemsForGoodsReturnRequest(storedDocumentMode);

    const newAttachments = attachments.filter(att => att.File);
    const existingAttachments = attachments.filter(att => !att.File);

    let uploadedAttachments: any[] = [];
    if (newAttachments.length > 0) {
      try {
        const filesToUpload = newAttachments.map(att => att.File as File);
        const uploadResults = await uploadAttachments(filesToUpload, "GoodsReturnRequest");
        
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

    const { Series: seriesValue, ...dataWithoutSeries } = data as Record<string, any>;
    const payload = {
      ...dataWithoutSeries,
      DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
      // Header-level discount was missing here entirely (only each line's own
      // DiscountPercent was sent below) - the footer's overall Discount% field
      // never reached SAP on either create or update. Add it like the other
      // purchase document pages do (see buildPurchaseDocumentPayload).
      DiscountPercent: discountPercent || 0,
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
          lastLoadedDocType !== DocumentType.Delivery &&
          lastLoadedDocType !== DocumentType.GoodsReturnRequest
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
        FileExtension: att.FileName.split('.').pop(),
        FileName: att.FileName.split('.').slice(0, -1).join('.'),
        SourcePath: att.SourcePath,
        UserID: "1",
        FreeText: att.FreeText,
        CopyToTarget: att.CopyToTarget ? "tYES" : "tNO",
      }))
    };

    console.log("Final Goods Return Request Payload:", JSON.stringify(payload, null, 2));

    if (DocEntry && Number(DocEntry) > 0 && lastLoadedDocType === DocumentType.GoodsReturnRequest) {
      try {
        await patchGoodsReturnRequest(Number(DocEntry), payload);
        const docNum = usePurchaseDocument.getState().DocNum;
        toast.success(`Goods Return Request #${docNum || DocEntry} updated successfully`);
      } catch (error) {
        const message = getSapErrorMessage(error);
        toast.error(message || "Failed to update Goods Return Request");
        throw error;
      }
      return;
    }

    try {
      const response = await postGoodsReturnRequest({
        ...payload,
        ...(Number(seriesValue) > 0 && { Series: Number(seriesValue) }),
      });
   
      if (response?.IsDraft) {
        toast.success("Goods Return Request submitted for approval.");
        return response;
      } else if (response?.DocEntry) {
        toast.success(`Goods Return Request #${response.DocNum} created successfully!`);
        return response;
      } else {
        throw new Error("Failed to create Goods Return Request");
      }
    } catch (error: any) {
      const message = getSapErrorMessage(error);
      toast.error(message || "Failed to create Goods Return Request. Please try again.");
      throw error;
    }
  };

  const handleSaveDraft = async (data: GoodsReturnRequestFormData) => {
    const { lines, DocEntry, lastLoadedDocType, documentMode: storedDocumentMode, discountPercent } = usePurchaseDocument.getState();
    const documentMode = forceItemsForGoodsReturnRequest(storedDocumentMode);
    const { Series: seriesValue, ...dataWithoutSeries } = data as Record<string, any>;

    const payload = {
      ...dataWithoutSeries,
      DocType: documentMode === "service" ? "dDocument_Service" : "dDocument_Items",
      // Same header-level discount gap as handleSubmit above.
      DiscountPercent: discountPercent || 0,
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
          lastLoadedDocType !== DocumentType.Delivery &&
          lastLoadedDocType !== DocumentType.GoodsReturnRequest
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
      ...(Number(seriesValue) > 0 && { Series: Number(seriesValue) }),
    };

    return await postGoodsReturnRequest(payload, true);
  };

  return (
    <PurchaseDocumentLayout
      schema={GoodsReturnRequestSchema}
      defaultValues={defaultValues}
      onSubmit={handleSubmit}
      onSaveDraft={handleSaveDraft}
      docType={DocumentType.GoodsReturnRequest}
    >
      <div className="flex flex-col gap-6">
        <PurchaseVendorHeader docType={DocumentType.GoodsReturnRequest} />
        <PurchaseItems />
        <PurchaseFooter />
      </div>
    </PurchaseDocumentLayout>
  );
}
