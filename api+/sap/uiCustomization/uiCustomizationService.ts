import apiClient from "@/lib/apiClient";
import {
  UicTemplate,
  UicTemplateUser,
  UicFieldPosition,
  UicAssignmentConflict,
  UicResolvedConfig,
} from "@/types/uiCustomization.type";

export const getUicTemplates = async (): Promise<UicTemplate[]> => {
  const response = await apiClient.get<UicTemplate[]>("api/UiCustomization/templates");
  return response.data ?? [];
};

export const getUicTemplate = async (code: string): Promise<UicTemplate | null> => {
  const response = await apiClient.get<UicTemplate>(`api/UiCustomization/templates/${encodeURIComponent(code)}`);
  return response.data ?? null;
};

export const createUicTemplate = async (dto: Partial<UicTemplate>): Promise<string> => {
  const response = await apiClient.post<{ Code: string }>("api/UiCustomization/templates", dto);
  return response.data.Code;
};

export const updateUicTemplate = async (code: string, dto: Partial<UicTemplate>): Promise<void> => {
  await apiClient.put(`api/UiCustomization/templates/${encodeURIComponent(code)}`, dto);
};

export const deleteUicTemplate = async (code: string, force = false): Promise<void> => {
  await apiClient.delete(`api/UiCustomization/templates/${encodeURIComponent(code)}`, { params: { force } });
};

export const getUicTemplateUsers = async (code: string): Promise<UicTemplateUser[]> => {
  const response = await apiClient.get<UicTemplateUser[]>(`api/UiCustomization/templates/${encodeURIComponent(code)}/users`);
  return response.data ?? [];
};

export const checkUicAssignmentConflicts = async (
  code: string,
  objType: string,
  userCodes: string[]
): Promise<UicAssignmentConflict[]> => {
  const response = await apiClient.post<UicAssignmentConflict[]>(
    `api/UiCustomization/templates/${encodeURIComponent(code)}/users/check-conflicts`,
    { objType, userCodes }
  );
  return response.data ?? [];
};

export const saveUicTemplateUsers = async (code: string, rows: Partial<UicTemplateUser>[]): Promise<void> => {
  await apiClient.put(`api/UiCustomization/templates/${encodeURIComponent(code)}/users`, { rows });
};

export const getUicTemplateDocTypes = async (code: string): Promise<string[]> => {
  const response = await apiClient.get<string[]>(`api/UiCustomization/templates/${encodeURIComponent(code)}/doc-types`);
  return response.data ?? [];
};

export const getUicFieldPositions = async (code: string, objType: string): Promise<UicFieldPosition[]> => {
  const response = await apiClient.get<UicFieldPosition[]>(`api/UiCustomization/templates/${encodeURIComponent(code)}/fields`, {
    params: { objType },
  });
  return response.data ?? [];
};

export const saveUicFieldPositions = async (
  code: string,
  objType: string,
  rows: Partial<UicFieldPosition>[],
  validFieldKeys: string[]
): Promise<void> => {
  await apiClient.put(`api/UiCustomization/templates/${encodeURIComponent(code)}/fields`, {
    objType,
    rows,
    validFieldKeys,
  });
};

export const resolveUicConfig = async (objType: string): Promise<UicResolvedConfig> => {
  const response = await apiClient.get<UicResolvedConfig>("api/UiCustomization/resolve", { params: { objType } });
  return response.data ?? { Source: "none", TemplateCode: null, FieldPositions: [] };
};
