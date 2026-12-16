import apiClient from "@/lib/apiClient";
import { getAccessToken } from "@/api+/sap/auth/authService";

export type JournalEntryRecord = Record<string, unknown> & {
  JdtNum?: string | number;
  TransId?: string | number;
  Number?: string | number;
};

type JournalEntryDetail = JournalEntryRecord & {
  data?: JournalEntryRecord;
  value?: JournalEntryRecord;
};

const getAuthHeaders = async () => {
  const token = getAccessToken() ?? "";

  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const parseResponseData = (data: unknown): unknown =>
  typeof data === "string" ? JSON.parse(data) : data;

const asArray = <T>(data: unknown): T[] => {
  const parsed = parseResponseData(data);
  if (Array.isArray(parsed)) return parsed as T[];

  if (parsed && typeof parsed === "object") {
    const wrapped = parsed as { value?: unknown; data?: unknown };
    if (Array.isArray(wrapped.value)) return wrapped.value as T[];
    if (Array.isArray(wrapped.data)) return wrapped.data as T[];
  }

  return [];
};

export const getJournalEntries = async (): Promise<JournalEntryRecord[]> => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.get("api/Financial/JournalEntries", { headers });
    return asArray<JournalEntryRecord>(response.data);
  } catch (error) {
    console.error("[API] Get Journal Entries Error:", error);
    throw error;
  }
};

export const getJournalEntryById = async (jdtNum: string | number) => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.get(
      `api/Financial/JournalEntries/${jdtNum}`,
      { headers },
    );
    const data = parseResponseData(response.data);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new TypeError("Journal entry details response must be an object.");
    }
    return data as JournalEntryDetail;
  } catch (error) {
    console.error("[API] Get Journal Entry By ID Error:", error);
    throw error;
  }
};

export const saveJournalEntry = async (payload: unknown) => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.post("api/Financial/JournalEntries", payload, {
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
    });
    return response.data;
  } catch (error) {
    console.error("[API] Save Journal Entry Error:", error);
    throw error;
  }
};

export const postJournalVoucherServiceAdd = async (payload: unknown) => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.post("api/Financial/JournalEntries", payload, {
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
    });
    return response.data;
  } catch (error) {
    console.error("[API] Post Journal Voucher Service Add Error:", error);
    throw error;
  }
};

export const getChartOfAccounts = async (skip = 0, search?: string) => {
  const params: Record<string, string | number> = {};
  if (skip > 0) params.skip = skip;
  if (search) params.search = search;
  const response = await apiClient.get("api/Accounting/ChartOfAccounts", {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  return response.data;
};

export const getJournalChartOfAccounts = async () => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.get("api/Accounting/ChartOfAccounts", { headers });
    return asArray(response.data);
  } catch (error) {
    console.error("[API] Get Chart Of Accounts Error:", error);
    throw error;
  }
};

export const fetchFreightWithCharges = async (): Promise<unknown[]> => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.get("api/Master/FetchFreightWithCharges", {
      headers,
    });
    return asArray(response.data);
  } catch (error) {
    console.error("[API] Fetch Freight With Charges Error:", error);
    throw error;
  }
};

export const updateJournalEntry = async (
  jdtNum: string | number,
  payload: unknown,
) => {
  try {
    const headers = await getAuthHeaders();
    const response = await apiClient.patch(
      `api/Financial/JournalEntries/${jdtNum}`,
      payload,
      {
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
      },
    );

    return {
      success: response.status === 204,
      status: response.status,
    };
  } catch (error) {
    console.error("[API] Update Journal Entry Error:", error);
    throw error;
  }
};

