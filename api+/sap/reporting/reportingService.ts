import apiClient, { reportingApiClient } from "@/lib/apiClient";
import axios from "axios";

export interface ReportParameterValue {
  Value: string;
  Description?: string;
}

// Shape of a parameter as PERSISTED by SAP_BUSINESS_ONE_WEB_API (the
// @REPORTS_PARAMETERS UDT) and returned by GetReports/GetAuthorizedReports — used for
// ReportData.Parameters below and by ReportParameterModal.tsx.
export interface ReportParameter {
  U_ParamName: string;
  U_ComponentType: string;
  U_ParamType: string;
  U_ParamValues?: ReportParameterValue[];
  Searchable?: boolean;
  U_PromptText?: string;
  U_IsMultiColumn?: boolean;
  U_IsOptional?: string;
}

export interface LiveReportParameterValue {
  value: string;
  description?: string;
}

export interface LiveReportParameter {
  name: string;
  type: string;
  componentType: string;
  values?: LiveReportParameterValue[];
  searchable?: boolean;
  promptText?: string;
  isMultiColumn?: boolean;
  isOptional?: boolean;
}

export interface ReportParameterRow {
  [column: string]: string | null;
}

export interface ReportParameterRowResult {
  columns: string[];
  keyColumn: string;
  rows: ReportParameterRow[];
  hasMore: boolean;
}

export interface ReportParameterSearchResult {
  values: ReportParameterValue[];
  hasMore: boolean;
}

export interface ReportData {
  Code?: string;
  Name?: string;
  U_EmployeeId: string;
  U_EmployeeName: string;
  U_UserCode: string;
  U_FileName: string;
  U_ActualFileName: string;
  U_ExtType: string;
  U_FilePath: string;
  U_ReportCode?: string;
  U_CanView?: string | boolean;
  U_CanPrint?: string | boolean;
  U_DocType?: string;
  U_Module?: string;
  U_ObjectCode?: string;
  U_IsDefault?: string;
  Parameters?: ReportParameter[];
}

export interface ReportFolderItem {
  name: string;
  path: string;
  type: "folder" | "file";
  children?: ReportFolderItem[];
}

export interface ImportReportPayload {
  reportName: string;
  fileName: string;
  filePath: string;
  userCode: string;
  userName: string;
  parameters: any[];
  docType: "Report" | "Layout";
  module?: string;
  objectCode: string;
  isDefault: "Y" | "N";
}

export interface ReportAccessPayload {
  userCode: string;
  reportCodes: string[];
}






export const isEmbeddedQueryParam = (paramName: string): boolean =>
  /^@?\s*select\s+/i.test(paramName || "");

export const SYSTEM_REPORT_PARAM_NAMES = new Set([
  "schema@",
  "schema",
  "dockey@",
  "dockey",
  "objectid@",
  "objectid",
]);

export const isSystemReportParameter = (paramName: string): boolean =>
  SYSTEM_REPORT_PARAM_NAMES.has((paramName || "").trim().toLowerCase());

export const isSapInternalReportParameter = (paramName: string): boolean =>
  /^pm-/i.test((paramName || "").trim());

/** Parameters the portal should show or persist (excludes system + internal Pm-*). */
export const isUserPromptReportParameter = (paramName: string): boolean =>
  !isSystemReportParameter(paramName) && !isSapInternalReportParameter(paramName);

export const filterUserPromptReportParameters = <T extends { U_ParamName: string }>(
  parameters: T[] | undefined | null
): T[] => (parameters || []).filter((p) => isUserPromptReportParameter(p.U_ParamName));

export const getReportParameters = async (
  filePath: string,
  database?: string
): Promise<LiveReportParameter[]> => {
  const params = new URLSearchParams({ filePath });
  if (database) params.append("database", database);

  const response = await reportingApiClient.get(
    `api/reports/GetReportParametersWithValues?${params.toString()}`
  );
  return response.data;
};

export const searchParameterValues = async (
  filePath: string,
  paramName: string,
  database: string | undefined,
  search: string,
  offset: number,
  limit = 20
): Promise<ReportParameterSearchResult> => {
  const params = new URLSearchParams({
    filePath,
    paramName,
    offset: String(offset),
    limit: String(limit),
  });
  if (database) params.append("database", database);
  if (search) params.append("search", search);

  const response = await reportingApiClient.get(
    `api/reports/SearchParameterValues?${params.toString()}`
  );
  // CrystalReportingAPI serializes this as lowercase ("value"/"description" -
  // ReportParameterValueInfo's own JsonProperty names), not the PascalCase
  // Value/Description every other consumer of ReportParameterValue expects (the
  // persisted/live-refresh path already converts this correctly in generate/page.tsx) -
  // map it here too so a live search/"Next" page doesn't render blank rows.
  const raw = response.data as { values?: { value: string; description?: string }[]; hasMore: boolean };
  return {
    values: (raw.values || []).map((v) => ({ Value: v.value, Description: v.description })),
    hasMore: raw.hasMore,
  };
};

export const searchParameterRows = async (
  filePath: string,
  paramName: string,
  database: string | undefined,
  search: string,
  offset: number,
  limit = 20
): Promise<ReportParameterRowResult> => {
  const params = new URLSearchParams({
    filePath,
    paramName,
    offset: String(offset),
    limit: String(limit),
  });
  if (database) params.append("database", database);
  if (search) params.append("search", search);

  const response = await reportingApiClient.get(
    `api/reports/SearchParameterRows?${params.toString()}`
  );
  return response.data;
};

export const getReportFolders = async (): Promise<ReportFolderItem[]> => {
  try {
    const response = await apiClient.get("api/ReportingAPI/GetFolders");
    return response.data || [];
  } catch (error) {
    console.error("Internal API failure:", error);
    return [];
  }
};

export const importReport = async (payload: ImportReportPayload[]) => {
  const response = await apiClient.post("api/ReportingAPI/ImportReports", payload);
  return response.data;
};

export const getAuthorizedReports = async (userCode: string): Promise<ReportData[]> => {
  try {
    const response = await apiClient.get(
      `api/ReportingAPI/GetAuthorizedReports?userCode=${encodeURIComponent(userCode)}`
    );
    return response.data || [];
  } catch (error) {
    console.error("Error fetching authorized reports:", error);
    throw error;
  }
};

export const saveReportAccess = async (payload: ReportAccessPayload) => {
  const response = await apiClient.post("api/ReportingAPI/SaveReportAccess", payload);
  return response.data;
};

export const uploadReport = async (formData: FormData) => {
  const response = await apiClient.post("api/ReportingAPI/Upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};

export const getReports = async (employeeId?: string, companyDB?: string): Promise<ReportData[]> => {
  const params = new URLSearchParams();
  if (employeeId && employeeId.trim() !== "" && employeeId !== "ALL") {
    params.append("employeeId", employeeId);
  }
  if (companyDB && companyDB.trim() !== "") {
    params.append("companyDB", companyDB);
  }
  const queryString = params.toString();
  const url = queryString ? `api/ReportingAPI/GetReports?${queryString}` : `api/ReportingAPI/GetReports`;
  const response = await apiClient.get(url);
  return response.data || [];
};

export const getLayouts = async (objectCode: string | number): Promise<ReportData[]> => {
  try {
    const response = await apiClient.get(`api/ReportingAPI/GetLayouts/${objectCode}`);
    return response.data || [];
  } catch (error) {
    console.error("Error fetching layouts:", error);
    return [];
  }
};

export const downloadReport = async (payload: any) => {
  const normalized = {
    FilePath: payload?.FilePath,
    database: payload?.database ?? "",
    format: payload?.format || "pdf",
    parameters: payload?.parameters ?? payload?.Parameters ?? {},
  };

  
  const response = await reportingApiClient.post(
    "api/reports/render",
    normalized,
    { responseType: "blob" }
  );

  const blob = new Blob([response.data], { type: "application/pdf" });
  const url = window.URL.createObjectURL(blob);

  return url;
};

export const updateComponent = async (payload: any) => {
  const response = await apiClient.post("api/ReportingAPI/UpdateReportLayout", payload);
  return response.data;
};

export const deleteComponent = async (code: string, type: string, companyDB?: string) => {
  const params = new URLSearchParams({
    code,
    type,
  });
  if (companyDB) {
    params.append("companyDB", companyDB);
  }
  const response = await apiClient.delete(`api/ReportingAPI/DeleteReportLayout?${params.toString()}`);
  return response.data;
};



