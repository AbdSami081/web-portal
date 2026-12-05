import apiClient, { cachedGet } from "@/lib/apiClient";
import { dedupeRequest } from "@/lib/api/requestDedupe";
import { getCachedPermissions, setCachedPermissions } from "@/lib/api/permissionsCache";

export interface PortalUser {
  empId: string;
  userCode?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  userId?: number;
  enabled?: string;
}

export type OhemUser = PortalUser;

export interface UserAccessEntry {
  moduleId: string;
  componentId: string;
}

export interface UserAccessSavePayload {
  userID: string;
  companyDB: string;
  permissions: { moduleID: string; componentID: string }[];
}

export const getUsers = async (companyDB: string): Promise<PortalUser[]> => {
  const response = await cachedGet<{ success: boolean; data: PortalUser[] }>(
    `api/Authorization/users`,
    { params: { companyDB }, timeout: 10000 }
  );
  return response.data ?? [];
};

export const getFieldAccessUsers = async (companyDB: string): Promise<PortalUser[]> => {
  const response = await cachedGet<{ success: boolean; data: PortalUser[] }>(
    `api/Authorization/field-access-users`,
    { params: { companyDB }, timeout: 10000 }
  );
  return response.data ?? [];
};

export const getUserAccess = async (
  empId: string,
  companyDB: string
): Promise<UserAccessEntry[]> => {
  const cached = getCachedPermissions(empId, companyDB);
  if (cached) return cached;

  const cacheKey = `user-access:${empId}:${companyDB}`;

  return dedupeRequest(cacheKey, async () => {
    const response = await apiClient.get<{ success: boolean; data: UserAccessEntry[] }>(
      `api/Authorization/user-access/${empId}`,
      { params: { companyDB }, timeout: 10000 }
    );
    const data = response.data.data ?? [];
    setCachedPermissions(empId, companyDB, data);
    return data;
  });
};

export const saveUserAccess = async (payload: UserAccessSavePayload): Promise<void> => {
  await apiClient.post("api/Authorization/save", {
    userID: payload.userID,
    companyDB: payload.companyDB,
    permissions: payload.permissions,
  });
};

export interface WebPortalConfigEntry {
  code: string;
  name: string;
  modules?: string;
  Code?: string;
  Name?: string;
}

export const getModules = async (companyDB: string): Promise<WebPortalConfigEntry[]> => {
  const response = await cachedGet<{ success: boolean; data: WebPortalConfigEntry[] }>(
    `api/Authorization/GetModules`,
    { params: { companyDB }, timeout: 10000 }
  );
  return response.data ?? [];
};

export { DOCUMENT_SPECIAL_RIGHTS_ACTIONS, GLOBAL_RIGHTS_ACTIONS } from "@/lib/config/rightsConfig";
export type DocumentSpecialRightAction = string;
export type GlobalRightAction = string;

export const getMyDocumentRights = async (menuId: string): Promise<string[]> => {
  try {
    const response = await apiClient.get<{ success: boolean; data: string[] }>(
      `api/Authorization/MyDocumentRights`,
      { params: { menuId }, timeout: 10000 }
    );
    return response.data.data ?? [];
  } catch (error) {
    console.error("Failed to fetch document rights:", error);
    return [];
  }
};

export const getDocumentRights = async (
  menuId: string,
  userId: string
): Promise<string[]> => {
  const response = await apiClient.get<{ success: boolean; data: string[] }>(
    `api/Authorization/DocumentRights`,
    { params: { menuId, userId }, timeout: 10000 }
  );
  return response.data.data ?? [];
};

export const saveDocumentRights = async (
  menuId: string,
  docType: number | string | undefined,
  userId: string,
  actions: string[]
): Promise<void> => {
  await apiClient.post("api/Authorization/DocumentRights/save", {
    menuId,
    docType: docType != null ? String(docType) : "",
    userId,
    actions,
  });
};
