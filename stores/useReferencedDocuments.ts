import { create } from "zustand";
import { DocumentReference } from "@/types/documentReference.type";
import { sapObjectType } from "@/lib/config/referencedDocuments";

interface ReferencedDocumentState {
  bound: boolean;
  ready: boolean;
  references: DocumentReference[];
  bind: () => void;
  unbind: () => void;
  replace: (references: DocumentReference[], ready?: boolean) => void;
}

export const useReferencedDocuments = create<ReferencedDocumentState>((set) => ({
  bound: false,
  ready: false,
  references: [],
  bind: () => set({ bound: true }),
  unbind: () => set({ bound: false, ready: false, references: [] }),
  replace: (references, ready = true) => set({ references, ready }),
}));

export function serviceLayerReferences(references: DocumentReference[]) {
  return references
    .filter((row) => row.RefDocEntry && row.TransactType)
    .map((row) => {
      const payload: Record<string, unknown> = {
        RefDocEntr: row.RefDocEntry,
        RefObjType: sapObjectType(row.TransactType),
      };
      const docNum = Number(row.RefDocNum);
      if (Number.isFinite(docNum) && docNum > 0) payload.RefDocNum = docNum;
      if (row.ExtDocNum) payload.ExtDocNum = row.ExtDocNum;
      if (row.Remarks) payload.Remark = row.Remarks;
      if (row.Date) payload.IssueDate = row.Date.slice(0, 10);
      return payload;
    });
}

export function withDocumentReferences<T extends object>(payload: T): T {
  const { bound, ready, references } = useReferencedDocuments.getState();
  if (!bound || !ready) return payload;
  return { ...payload, DocumentReferences: serviceLayerReferences(references) };
}
