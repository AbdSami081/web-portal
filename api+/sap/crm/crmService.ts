import apiClient from "@/lib/apiClient";

const parseResponse = (data: unknown): unknown => {
  if (typeof data !== "string") return data;
  const trimmed = data.trim();
  return trimmed ? JSON.parse(trimmed) : undefined;
};

const normalizeRecord = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(normalizeRecord);
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key ? `${key[0].toUpperCase()}${key.slice(1)}` : key,
      normalizeRecord(nestedValue),
    ]),
  );
};

const unwrapList = (data: unknown): Record<string, unknown>[] => {
  let current = parseResponse(data);

  for (let depth = 0; depth < 4; depth++) {
    if (Array.isArray(current)) {
      return current.filter(
        (item): item is Record<string, unknown> =>
          item !== null && typeof item === "object" && !Array.isArray(item),
      ).map((item) => normalizeRecord(item) as Record<string, unknown>);
    }
    if (!current || typeof current !== "object") return [];

    const record = current as Record<string, unknown>;
    const list =
      record.value ?? record.Value ??
      record.data ?? record.Data ??
      record.items ?? record.Items ??
      record.results ?? record.Results ??
      record.activities ?? record.Activities ??
      record.campaigns ?? record.Campaigns;
    if (list === undefined) return [];
    current = parseResponse(list);
  }

  return [];
};

const unwrapResponse = (data: unknown): unknown => {
  let current = parseResponse(data);
  for (let depth = 0; depth < 4; depth++) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return current;
    const record = current as Record<string, unknown>;
    const list = record.value ?? record.Value;
    if (Array.isArray(list)) {
      return normalizeRecord(list.length === 1 ? list[0] : list);
    }
    const nested =
      record.data ?? record.Data ??
      record.result ?? record.Result ??
      record.document ?? record.Document ??
      (typeof record.activity === "object" ? record.activity : undefined) ??
      (typeof record.campaign === "object" ? record.campaign : undefined);
    if (nested === undefined) return normalizeRecord(current);
    current = parseResponse(nested);
  }
  return normalizeRecord(current);
};

const listParams = (skip: number, top: number, search: string) => ({
  skip,
  top,
  search: search.trim() || undefined,
});

export const getActivities = async (skip = 0, top = 100, search = "") => {
  const response = await apiClient.get("api/CRM/Activities", {
    params: listParams(skip, top, search),
  });
  return unwrapList(response.data);
};

export const getActivityLocations = async (): Promise<{ Code: number | string; Name: string }[]> => {
  const response = await apiClient.get("api/CRM/ActivityLocations");
  return unwrapList(response.data) as { Code: number | string; Name: string }[];
};

export const getActivityTypes = async (): Promise<{ Code: number | string; Name: string }[]> => {
  const response = await apiClient.get("api/CRM/ActivityTypes");
  return unwrapList(response.data) as { Code: number | string; Name: string }[];
};

export const getActivityStatuses = async (): Promise<{ StatusId: number | string; StatusName: string; StatusDescription?: string | null }[]> => {
  const response = await apiClient.get("api/CRM/ActivityStatuses");
  return unwrapList(response.data) as { StatusId: number | string; StatusName: string; StatusDescription?: string | null }[];
};

export const getCampaignResponseTypes = async (): Promise<{ ResponseType: string; ResponseTypeDescription: string; IsActive?: string }[]> => {
  const response = await apiClient.get("api/CRM/CampaignResponseType");
  return unwrapList(response.data) as { ResponseType: string; ResponseTypeDescription: string; IsActive?: string }[];
};

export const getActivity = async (activityCode: number | string) => {
  const response = await apiClient.get(`api/CRM/Activities/${encodeURIComponent(String(activityCode))}`);
  return unwrapResponse(response.data);
};

export const postActivity = async (payload: any) => {
  if (process.env.NODE_ENV === "development") {
    console.log("POST api/CRM/Activities request body:", payload);
  }
  const response = await apiClient.post("api/CRM/Activities", payload);
  return unwrapResponse(response.data);
};

export const patchActivity = async (docEntry: number | string, payload: any) => {
  if (process.env.NODE_ENV === "development") {
    console.log("PATCH api/CRM/Activities request body:", payload);
  }
  const response = await apiClient.patch(
    `api/CRM/Activities/${encodeURIComponent(String(docEntry))}`,
    payload,
  );
  return unwrapResponse(response.data);
};

export const getSalesOpportunities = async (skip = 0, top = 100, search = "") => {
  const response = await apiClient.get("api/CRM/SalesOpportunities", {
    params: listParams(skip, top, search),
  });
  return unwrapList(response.data);
};

export const getSalesOpportunity = async (sequentialNo: number | string) => {
  const response = await apiClient.get(
    `api/CRM/SalesOpportunities/${encodeURIComponent(String(sequentialNo))}`,
  );
  return unwrapResponse(response.data);
};

export const postSalesOpportunity = async (payload: any) => {
  console.log("POST api/CRM/SalesOpportunities request body:", JSON.stringify(payload, null, 2));
  const response = await apiClient.post("api/CRM/SalesOpportunities", payload);
  return unwrapResponse(response.data);
};

export const patchSalesOpportunity = async (docEntry: number | string, payload: any) => {
  if (process.env.NODE_ENV === "development") {
    console.log("PATCH api/CRM/SalesOpportunities request body:", payload);
  }
  const response = await apiClient.patch(
    `api/CRM/SalesOpportunities/${encodeURIComponent(String(docEntry))}`,
    payload,
  );
  return unwrapResponse(response.data);
};

export const getCampaigns = async (skip = 0, top = 100, search = "") => {
  const response = await apiClient.get("api/CRM/Campaigns", {
    params: listParams(skip, top, search),
  });
  return unwrapList(response.data);
};

export const getCampaign = async (campaignNumber: number | string) => {
  const response = await apiClient.get(`api/CRM/Campaigns/${encodeURIComponent(String(campaignNumber))}`);
  return unwrapResponse(response.data);
};

export const postCampaign = async (payload: any) => {
  const response = await apiClient.post("api/CRM/Campaigns", payload);
  return unwrapResponse(response.data);
};

export const patchCampaign = async (docEntry: number | string, payload: any) => {
  if (process.env.NODE_ENV === "development") {
    console.log("PATCH api/CRM/Campaigns request body:", payload);
  }
  const response = await apiClient.patch(
    `api/CRM/Campaigns/${encodeURIComponent(String(docEntry))}`,
    payload,
  );
  return unwrapResponse(response.data);
};
