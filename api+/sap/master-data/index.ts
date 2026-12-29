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
  Text: string;
}

export const getRemarksTemplates = async (): Promise<RemarksTemplate[]> => {
  const res = await apiClient.get("api/Master/GetRemarksTemplates");
  const raw = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  const rows: any[] = Array.isArray(raw) ? raw : raw?.value ?? [];

  return rows
    .map((row) => ({
      Code: String(row.Code ?? row.TemplateCode ?? row.AbsEntry ?? ""),
      Name: String(row.Name ?? row.TemplateName ?? row.Description ?? ""),
      Text: String(row.Remarks ?? row.Text ?? row.TemplateText ?? row.Name ?? ""),
    }))
    .filter((row) => row.Code || row.Name);
};
