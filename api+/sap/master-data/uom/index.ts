import { cachedGet } from "@/lib/apiClient";

export async function getUOMs(): Promise<{ AbsEntry: number; Code: string; Name: string }[]> {
  try {
    const data = await cachedGet<any>(`api/Master/GetUnitOfMeasurments`, { timeout: 10000 });

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;

    return [];
  } catch (error) {
    console.error("Failed to fetch UoMs:", error);
    return [];
  }
}

export async function getUOMsByGroup(
  ugpEntry: number
): Promise<{ AbsEntry: number; Code: string; Name: string }[]> {
  try {
    const data = await cachedGet<any>(
      `api/Master/GetUnitOfMeasurementsByGroup?ugpEntry=${ugpEntry}`,
      { timeout: 10000 }
    );

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;

    return [];
  } catch (error) {
    console.error("Failed to fetch UoMs by group:", error);
    return [];
  }
}

// NOTE: backend doesn't have this endpoint yet - it needs to be added (mirroring
// GetUnitOfMeasurments above), returning each UoM Group's AbsEntry + GroupName, so
// the "UoM Group" column can show the group's name like SAP's own UI does instead
// of the raw UgpEntry number. Until then this returns [] and the column is blank.
export async function getUoMGroups(): Promise<{ AbsEntry: number; GroupName: string }[]> {
  try {
    const data = await cachedGet<any>(`api/Master/GetUnitOfMeasurementGroups`, { timeout: 10000 });

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;

    return [];
  } catch (error) {
    console.error("Failed to fetch UoM Groups:", error);
    return [];
  }
}