import apiClient from "@/lib/apiClient";

export const getDocumentUDFs = async (
  tableName: string,
  skip = 0
): Promise<any> => {
  if (!tableName) return [];

  const res = await apiClient.get(
    `api/Master/GetDocumentUDFs?tableName=${encodeURIComponent(tableName)}${skip > 0 ? `&skip=${skip}` : ""}`
  );

  return res.data;
};

export interface RemarksTemplate {
  Code: string;
  Name: string;
}

export const getRemarksTemplates = async (): Promise<RemarksTemplate[]> => {
  const res = await apiClient.get("api/Master/GetRemarksTemplates");
  const raw = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  const rows: any[] = Array.isArray(raw) ? raw : raw?.value ?? [];

  return rows
    .map((row) => ({
      Code: String(row.Code ?? ""),
      Name: String(row.Name ?? ""),
    }))
    .filter((row) => row.Name);
};
