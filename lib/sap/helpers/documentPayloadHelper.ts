import { useBranchStore } from "@/stores/useBranchStore";
import { withDocumentReferences } from "@/stores/useReferencedDocuments";
import { clientSettings } from "@/lib/config/Client/clientSettings";

export const resolveBranchId = (documentBranch?: number | null): number | undefined => {
  if (!clientSettings.branchEnabled) return undefined;
  return documentBranch ?? useBranchStore.getState().sessionDefaultBranch ?? undefined;
};

export const withDefaultBPLId = <T extends Record<string, unknown>>(
  payload: T,
  documentBranch?: number | null
): T & { BPL_IDAssignedToInvoice?: number } => {
  if (!clientSettings.branchEnabled) {
    const { BPL_IDAssignedToInvoice: _bplInv, BPLId: _bplId, ...rest } = payload as Record<string, unknown>;
    return withDocumentReferences(rest) as T & { BPL_IDAssignedToInvoice?: number };
  }
  const payloadBranch = (payload as any).BPL_IDAssignedToInvoice ?? (payload as any).BPLId;
  const branchId = resolveBranchId(documentBranch ?? payloadBranch);
  const withBranch = branchId === undefined
    ? payload
    : { ...payload, BPL_IDAssignedToInvoice: branchId };
  return withDocumentReferences(withBranch);
};
