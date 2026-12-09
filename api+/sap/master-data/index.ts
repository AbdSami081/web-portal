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
