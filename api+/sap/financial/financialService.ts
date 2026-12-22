import apiClient from "@/lib/apiClient";

export const getChartOfAccounts = async (skip = 0, search?: string) => {
  const params: Record<string, string | number> = {};
  if (skip > 0) params.skip = skip;
  if (search) params.search = search;
  const response = await apiClient.get(
    "api/Accounting/ChartOfAccounts",
    { params: Object.keys(params).length > 0 ? params : undefined }
  );
  return response.data;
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

export const getJournalEntries = async (): Promise<Record<string, unknown>[]> => {
  const response = await apiClient.get("api/Financial/JournalEntries");
  return asArray(response.data);
};

export const getJournalEntryById = async (jdtNum: string | number) => {
  const response = await apiClient.get(`api/Financial/JournalEntries/${jdtNum}`);
  const data = parseResponseData(response.data);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("Journal entry details response must be an object.");
  }
  return data as Record<string, unknown>;
};

export const saveJournalEntry = async (payload: unknown) => {
  const response = await apiClient.post("api/Financial/JournalEntries", payload);
  return response.data;
};

export const updateJournalEntry = async (jdtNum: string | number, payload: unknown) => {
  const response = await apiClient.patch(`api/Financial/JournalEntries/${jdtNum}`, payload);
  return { success: response.status === 204, status: response.status };
};

export const getTransactionCodes = async (): Promise<{ Code: string; Name: string }[]> => {
  const response = await apiClient.get("api/Accounting/TransactionCodes");
  return asArray(response.data);
};

export interface JournalEntryListRow {
  JdtNum: number;
  Number: number;
  RefDate: string;
  Memo: string;
  Ref1: string;
  UserName: string;
}

export const getJournalEntriesList = async (search?: string): Promise<JournalEntryListRow[]> => {
  const response = await apiClient.get("api/Financial/JournalEntriesList", {
    params: search ? { search } : undefined,
  });
  return asArray(response.data);
};

export interface JournalVoucherListRow {
  BatchNum: number;
  Status: string;
  DateID: string;
  LocTotal: number;
  Remarks: string;
  UserName: string;
}

export interface JournalVoucherEntryRow {
  BatchNum: number;
  TransId: number;
  BtfStatus: string;
  LocTotal: number;
  FcTotal: number;
  Memo: string;
  IsCoEntry: string;
}

export const getJournalVouchers = async (openOnly = true): Promise<JournalVoucherListRow[]> => {
  const response = await apiClient.get("api/Financial/JournalVouchers", { params: { openOnly } });
  return asArray(response.data);
};

export const getJournalVoucherEntries = async (batchNum: number): Promise<JournalVoucherEntryRow[]> => {
  const response = await apiClient.get(`api/Financial/JournalVouchers/${batchNum}/Entries`);
  return asArray(response.data);
};

export const postJournalVoucher = async (payload: unknown) => {
  const response = await apiClient.post("api/Financial/JournalVouchersService_Add", payload);
  return response.data;
};

export const postJournalVoucherClose = async (batchNum: number) => {
  const response = await apiClient.post(`api/Financial/JournalVouchers/${batchNum}/Post`);
  return response.data;
};

