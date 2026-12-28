import { cachedGet } from "@/lib/apiClient";

export interface BinLocation {
  AbsEntry: number;
  BinCode: string;
  Warehouse?: string;
  [key: string]: any;
}

const extractBinPage = (result: unknown): { items: BinLocation[]; nextLink: string | null } => {
  if (Array.isArray(result)) {
    return { items: result, nextLink: null };
  }
  const obj = result as any;
  return {
    items: obj?.value ?? [],
    nextLink: obj?.["@odata.nextLink"] ?? null,
  };
};

// Commented out for testing - pagination loop was throwing an error, user is
// checking it. Was meant to mirror SAP Service Layer's own BinLocations
// entity, which pages at 20 records (see @odata.nextLink) - same shape as
// useUDFStore's fetchAllUdfPages - following the backend's skip param page by
// page until nextLink is gone, so every warehouse's bins come back, not just
// the first page's (which happened to be all one warehouse).
// export async function getBinLocations(): Promise<BinLocation[]> {
//   const all: BinLocation[] = [];
//   let skip = 0;
//   let nextLink: string | null = null;
//
//   try {
//     do {
//       const result = await cachedGet<any>(`api/Master/BinLocations`, {
//         params: skip > 0 ? { skip } : undefined,
//         timeout: 10000,
//       });
//       const page = extractBinPage(result);
//       all.push(...page.items);
//       nextLink = page.nextLink;
//       skip += 20;
//     } while (nextLink);
//
//     return all;
//   } catch (error) {
//     console.error("Failed to fetch Bin Locations:", error);
//     return all;
//   }
// }

export async function getBinLocations(): Promise<BinLocation[]> {
  try {
    const data = await cachedGet<any>(`api/Master/BinLocations`, { timeout: 10000 });

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;

    return [];
  } catch (error) {
    console.error("Failed to fetch Bin Locations:", error);
    return [];
  }
}
