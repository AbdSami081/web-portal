import apiClient from "@/lib/apiClient";

export interface DefaultSeriesResult {
  hasSeries: boolean;
  series: number | null;
  seriesName: string | null;
  error: string | null;
}

export const getDefaultSeries = async (
  objectCode: string | number,
  documentSubType = ""
): Promise<DefaultSeriesResult> => {
  const res = await apiClient.get("api/Master/DefaultSeries", {
    params: { objectCode: String(objectCode), documentSubType },
  });

  const data =
    typeof res.data === "string" ? JSON.parse(res.data) : res.data;

  return {
    hasSeries: data?.HasSeries === true,
    series: data?.Series ?? null,
    seriesName: data?.SeriesName ?? null,
    error: data?.Error ?? null,
  };
};

export interface DocumentSeriesEntry {
  Series: number;
  Name: string;
}

export const getDocumentSeriesList = async (
  objectCode: string | number,
  documentSubType = ""
): Promise<DocumentSeriesEntry[]> => {
  const res = await apiClient.get("api/Master/DocumentSeries", {
    params: { objectCode: String(objectCode), documentSubType },
  });

  const data =
    typeof res.data === "string" ? JSON.parse(res.data) : res.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.value)) return data.value;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};
