import apiClient from "@/lib/apiClient";
import { DocumentReference } from "@/types/documentReference.type";

export async function getDocumentReferences(
  objType: number,
  docEntry: number
): Promise<DocumentReference[]> {
  try {
    const res = await apiClient.get(`api/ReferencedDocuments/${objType}/${docEntry}`);
    return (res.data?.value ?? res.data ?? []) as DocumentReference[];
  } catch (error: any) {
    console.error("Get Document References Error:", error?.response?.data || error);
    throw error;
  }
}

export async function getDocumentsReferencingThis(
  objType: number,
  docEntry: number
): Promise<DocumentReference[]> {
  try {
    const res = await apiClient.get(`api/ReferencedDocuments/${objType}/${docEntry}/referenced-by`);
    return (res.data?.value ?? res.data ?? []) as DocumentReference[];
  } catch (error: any) {
    console.error("Get Documents Referencing This Error:", error?.response?.data || error);
    throw error;
  }
}

export async function saveDocumentReferences(
  objType: number,
  docEntry: number,
  references: DocumentReference[]
): Promise<void> {
  try {
    await apiClient.post(`api/ReferencedDocuments/${objType}/${docEntry}`, references);
  } catch (error: any) {
    console.error("Save Document References Error:", error?.response?.data || error);
    throw error;
  }
}

export async function deleteDocumentReference(
  objType: number,
  docEntry: number,
  refDocEntry: number,
  refObjType: number
): Promise<void> {
  try {
    await apiClient.delete(
      `api/ReferencedDocuments/${objType}/${docEntry}/${refObjType}/${refDocEntry}`
    );
  } catch (error: any) {
    console.error("Delete Document Reference Error:", error?.response?.data || error);
    throw error;
  }
}
