import apiClient from "@/lib/apiClient";
import { WithholdingTaxCodeDefinition } from "@/types/withholdingTax.type";
import { BusinessPartner } from "@/types/sales/businessPartner.type";

export const getWithholdingTaxCodes = async (
  codes: string[]
): Promise<WithholdingTaxCodeDefinition[]> => {
  if (!codes || codes.length === 0) return [];
  try {
    const res = await apiClient.get("api/Accounting/WithholdingTaxCodes", {
      params: { codes: codes.join(",") },
    });
    const data =
      typeof res.data === "string" ? JSON.parse(res.data) : res.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;
    return [];
  } catch (error) {
    console.error("Get Withholding Tax Codes Error:", error);
    throw error;
  }
};

export const getBusinessPartnerFull = async (
  cardCode: string
): Promise<BusinessPartner | null> => {
  try {
    const res = await apiClient.get(
      `api/BusinessPartner/BusinessPartners/${encodeURIComponent(cardCode)}/Full`
    );
    const data =
      typeof res.data === "string" ? JSON.parse(res.data) : res.data;
    return data ?? null;
  } catch (error) {
    console.error("Get Business Partner Full Error:", error);
    return null;
  }
};
