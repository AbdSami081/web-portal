"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveDocNavParams } from "@/lib/docNavParams";
import { toast } from "sonner";
import { z } from "zod";
import { InvDocumentHeader } from "@/components/Inventory/shared/InvDocumentHeader";
import { InvDocumentItems } from "@/components/Inventory/shared/InvDocumentItems";
import InvDocumentFooter from "@/components/Inventory/shared/InvDocumentFooter";
import { InvDocumentLayout } from "@/components/Inventory/shared/InvDocumentLayout";
import { useInventoryDocument } from "@/stores/inventory/useInventoryDocument";
import { DocumentType } from "@/types/master/DocumentType";
import { getDraftDocument, SaveDraftToDocument, buildSaveDraftToDocumentPayload } from "@/api+/sap/draft/draftService";
import { Loader2 } from "lucide-react";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { hydrateLineOnHand } from "@/lib/sap/helpers/onHandHelper";

const draftSchema = z.object({
  CardCode: z.string().optional(),
  CardName: z.string().optional(),
  DocDate: z.string().optional(),
  TaxDate: z.string().optional(),
  DocDueDate: z.string().optional(),
  FromWarehouse: z.string().optional(),
  ToWarehouse: z.string().optional(),
  Comments: z.string().optional(),
  DocEntry: z.any().optional(),
  DocNum: z.any().optional(),
  BPL_IDAssignedToInvoice: z.number().optional(),
}).loose();

type DraftFormData = z.infer<typeof draftSchema>;

export default function InventoryDraftPage() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const docNav = resolveDocNavParams(searchParams, pathname);
  const draftEntryStr = docNav.draftEntry ?? null;
  const docTypeParam = docNav.docType ?? null;

  const [isLoading, setIsLoading] = useState(true);
  const [targetDocType, setTargetDocType] = useState<DocumentType>(() => {
    const code = Number(docTypeParam);
    if (!isNaN(code) && code > 0) return code as DocumentType;
    return DocumentType.InvTransfer;
  });

  const [defaultValues, setDefaultValues] = useState<DraftFormData>({
    CardCode: "",
    CardName: "",
    DocDate: new Date().toISOString().split("T")[0],
    TaxDate: new Date().toISOString().split("T")[0],
    DocDueDate: new Date().toISOString().split("T")[0],
    FromWarehouse: "",
    ToWarehouse: "",
    Comments: "",
  });

  const { loadFromDocument } = useInventoryDocument();

  useEffect(() => {
    const draftId = Number((draftEntryStr ?? "").toString().trim().split(/\s+/)[0]);
    if (!draftId || isNaN(draftId)) {
      setIsLoading(false);
      return;
    }

    const loadDraft = async () => {
      setIsLoading(true);
      try {
        const res = await getDraftDocument(draftId);
        if (res) {
          const documentData = {
            ...res,
            Comments: res.Comments ?? "",
            DocumentLines: (res.DocumentLines || []).map((line: any) => ({ ...line })),
          };

          useInventoryDocument.getState().setLoadedDraftData(documentData);

          // SAP doesn't always return DocObjectCode in a cleanly numeric form - falling
          // through to Number() unchecked let a NaN slip into targetDocType, which then
          // flowed into the approval request as ObjectType: "NaN" and SAP rejected the
          // whole re-approval submission.
          const parsedObjectCode = documentData.DocObjectCode !== undefined && documentData.DocObjectCode !== null
            ? Number(documentData.DocObjectCode)
            : NaN;
          const inferredDocType = !isNaN(parsedObjectCode) && parsedObjectCode > 0
            ? (parsedObjectCode as DocumentType)
            : targetDocType;

          setTargetDocType(inferredDocType);
          loadFromDocument(documentData, inferredDocType, true);

          // SAP's document data never carries current warehouse stock on a line - the
          // normal "open existing document" flow already re-runs this lookup
          // (InvDocumentHeader), but loading via the draft link never did, so Qty In
          // Whs / Committed / Ordered stayed blank for every line coming from a draft.
          void hydrateLineOnHand(
            useInventoryDocument.getState().lines,
            (patch) => {
              useInventoryDocument.setState((s) => ({
                lines: s.lines.map((line, idx) =>
                  patch.has(idx) ? { ...line, ...patch.get(idx) } : line
                ),
              }));
            },
            (line: any) => line.WhsCode || line.FromWhsCode
          );

          setDefaultValues((prev) => ({
            ...prev,
            CardCode: documentData.CardCode || "",
            CardName: documentData.CardName || "",
            DocDate: documentData.DocDate ? documentData.DocDate.split("T")[0] : prev.DocDate,
            TaxDate: documentData.TaxDate ? documentData.TaxDate.split("T")[0] : prev.TaxDate,
            DocDueDate: documentData.DocDueDate ? documentData.DocDueDate.split("T")[0] : prev.DocDueDate,
            FromWarehouse: documentData.FromWarehouse || "",
            ToWarehouse: documentData.ToWarehouse || "",
            Comments: documentData.Comments || "",
          }));

          // Draft loaded — form is populated, no extra toast needed here.
        } else {
          toast.error(`Draft #${draftId} not found.`);
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to load draft document.");
      } finally {
        setIsLoading(false);
      }
    };

    loadDraft();
  }, [draftEntryStr]);

  const handleCreateDocument = async (data: DraftFormData) => {
    const draftId = Number(draftEntryStr);
    if (!draftId || isNaN(draftId)) {
      toast.error("Invalid draft entry.");
      return;
    }

    const payload = buildSaveDraftToDocumentPayload(draftId);

    try {
      toast.loading("Creating document from draft...", { id: "save-draft-inv" });
      const created = await SaveDraftToDocument(payload);
      if (created) {
        toast.success("Document created successfully from draft!", { id: "save-draft-inv" });
        return created;
      } else {
        toast.error("Failed to create document from draft.", { id: "save-draft-inv" });
      }
    } catch (err: any) {
      toast.error(getSapErrorMessage(err), { id: "save-draft-inv" });
      throw err;
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span>Loading draft document...</span>
        </div>
      </div>
    );
  }

  return (
    <InvDocumentLayout
      key={targetDocType}
      schema={draftSchema}
      defaultValues={defaultValues}
      onSubmit={handleCreateDocument}
      docType={targetDocType}
      skipAutoReset   
    >
      <InvDocumentHeader />
      <InvDocumentItems />
      <InvDocumentFooter />
    </InvDocumentLayout>
  );
}