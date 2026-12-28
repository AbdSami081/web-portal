import apiClient from "@/lib/apiClient";

export const getDocumentsList = async (
  resourceName: string,
  skip: number = 0,
  top: number = 20,
  search?: string,
  allUsers?: boolean,
  cardCode?: string,
  select?: string
): Promise<any[]> => {
  try {
    const trimmedSearch = search?.trim();

    const res = await apiClient.get(
      `api/Documents/getAll/${resourceName}`,
      {
        params: { skip, top, search: trimmedSearch || undefined, allUsers: allUsers || undefined, cardCode: cardCode || undefined, select: select || undefined },
        timeout: 45000,
      }
    );

    const raw = typeof res.data === "string" ? JSON.parse(res.data) : res.data;

    const data = raw.value ?? [];

    (data as any).hasMore = raw.hasMore ?? data.length >= top;

    return data;
  } catch (error: any) {
    console.error("Get Documents List Error:", error?.response?.data || error);
    throw error;
  }
};
export type DocumentNavigationDirection = "first" | "previous" | "next" | "last";

export interface NavigatedDocument {
  DocEntry?: number;
  DocNum?: number;
  AbsoluteEntry?: number;
  DocumentNumber?: number;
  CardCode?: string;
  CardName?: string;
  [key: string]: unknown;
}

export const navigateDocument = async (
  resourceName: string,
  direction: DocumentNavigationDirection,
  current: { docEntry?: number; cardCode?: string } = {}
): Promise<NavigatedDocument | null> => {
  const res = await apiClient.get(`api/Documents/navigate/${resourceName}`, {
    params: {
      direction,
      docEntry: current.docEntry ?? undefined,
      cardCode: current.cardCode || undefined,
    },
    timeout: 30000,
  });

  const raw = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  if (!raw?.found || !raw?.document) return null;
  return raw.document as NavigatedDocument;
};
