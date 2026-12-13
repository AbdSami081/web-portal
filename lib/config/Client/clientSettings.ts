import { getFieldDef } from "@/lib/config/documentFieldsConfig";

export const clientSettings = {
  branchEnabled: false,
  multiSelectCopyFromEnabled: false,
  seriesEnabled: false,
  draftEnabled: false,
};

const BRANCH_FIELD_NAMES = new Set(["bpl_idassignedtoinvoice", "bplid"]);
const SERIES_FIELD_NAMES = new Set(["series"]);

export const isBranchFieldKey = (fieldName?: string | null): boolean =>
  !!fieldName && BRANCH_FIELD_NAMES.has(fieldName.trim().toLowerCase());

export const isSeriesFieldKey = (fieldName?: string | null): boolean =>
  !!fieldName && SERIES_FIELD_NAMES.has(fieldName.trim().toLowerCase());

export const getFieldSettings = (
  objtype: number,
  fieldGroup: "headerFieds" | "linesFieds",
  fieldName: string
) => {
  if (!clientSettings.branchEnabled && isBranchFieldKey(fieldName)) {
    return { visible: false, enable: false };
  }
  if (!clientSettings.seriesEnabled && isSeriesFieldKey(fieldName)) {
    return { visible: false, enable: false };
  }
  const def = getFieldDef(objtype, fieldGroup, fieldName);
  if (def?.enabled === false) {
    return { visible: false, enable: false };
  }
  return { visible: true, enable: true };
};
