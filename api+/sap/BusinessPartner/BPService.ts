import apiClient from "@/lib/apiClient";

export const saveBusinessPartner = async (payload: any) => {
  try {
    const res = await apiClient.post(
      "api/BusinessPartner/BusinessPartners",
      payload
    );

    return res.data;
  } catch (error) {
    console.error("Save Business Partner Error:", error);
    throw error;
  }
};

export interface BusinessPartnerCategory {
  Code: string;
  Name: string;
}

export const getBusinessPartnerCategories = async (): Promise<BusinessPartnerCategory[]> => {
  try {
    const res = await apiClient.get("api/Master/GetBusinessPartnerCategories");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    return Array.isArray(data)
      ? data
      : Array.isArray(data.value)
      ? data.value
      : [];
  } catch (error) {
    console.error("Get Business Partner Categories Error:", error);
    throw error;
  }
};

export interface BusinessPartnerGroup {
  Code: number;
  Name: string;
}

export const getBusinessPartnerGroups = async (): Promise<BusinessPartnerGroup[]> => {
  try {
    const res = await apiClient.get("api/Master/GetBusinessPartnerGroups");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Business Partner Groups Error:", error);
    throw error;
  }
};

export interface Currency {
  Code: string;
  Name: string;
}

export const getCurrencies = async (): Promise<Currency[]> => {
  try {
    const res = await apiClient.get("api/Master/GetCurrencies");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Currencies Error:", error);
    throw error;
  }
};

export interface BusinessPartnerProject {
  Code: string;
  Name: string;
  ValidFrom: string;
  ValidTo: string;
  Active: string;
}

export const getBusinessPartnerProjects = async (): Promise<BusinessPartnerProject[]> => {
  try {
    const res = await apiClient.get("api/Master/GetBusinessPartnerProjects");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Business Partner Projects Error:", error);
    throw error;
  }
};

export interface Industry {
  IndustryCode: number;
  IndustryName: string;
  IndustryDescription: string;
}

export const getIndustries = async (): Promise<Industry[]> => {
  try {
    const res = await apiClient.get("api/Master/GetIndustries");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Industries Error:", error);
    throw error;
  }
};

export interface BusinessPartnerType {
  Code: string;
  Name: string;
}
export const getBusinessPartnerTypes = async (): Promise<BusinessPartnerType[]> => {
  try {
    const res = await apiClient.get("api/Master/GetBusinessPartnerTypes");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Business Partner Types Error:", error);
    throw error;
  }
};

export interface ShippingType {
  Code: number;
  Name: string;
  Website: string | null;
}
export const getShippingTypes = async (): Promise<ShippingType[]> => {
  try {
    const res = await apiClient.get("api/Master/GetShippingTypesList");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Shipping Types Error:", error);
    throw error;
  }
};

export type LogisticsMasterOption = Record<string, unknown>;

const getLogisticsMasterOptions = async (
  endpoint: string,
): Promise<LogisticsMasterOption[]> => {
  try {
    const res = await apiClient.get(`api/Master/${endpoint}`);
    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;
    if (Array.isArray(data?.data)) return data.data;

    return [];
  } catch (error) {
    console.error(`Get ${endpoint} Error:`, error);
    throw error;
  }
};

export const getShipToOptions = async (): Promise<LogisticsMasterOption[]> => {
  const businessPartners = await getLogisticsMasterOptions("GetShipTo");

  return businessPartners.flatMap((partner) => {
    const addresses = partner.BPAddresses;
    if (!Array.isArray(addresses)) {
      return partner.AddressName ? [partner] : [];
    }

    return addresses
      .filter((address): address is LogisticsMasterOption =>
        Boolean(address && typeof address === "object"),
      )
      .filter((address) => {
        const type = String(address.AddressType ?? address.Type ?? "").toLowerCase();
        return !type || type.includes("ship");
      })
      .map((address) => ({
        ...address,
        CardCode: partner.CardCode,
        CardName: partner.CardName,
        IsDefaultShipTo: address.AddressName === partner.ShipToDefault,
      }));
  });
};

export const getBillToOptions = () => getLogisticsMasterOptions("GetBillTo");
export const getUserLanguageOptions = () =>
  getLogisticsMasterOptions("GetUserLanguages");
export const getBpChannelNameOptions = () =>
  getLogisticsMasterOptions("GetBpChannelName");
export const getBpChannelContactOptions = async (): Promise<LogisticsMasterOption[]> => {
  const businessPartners = await getLogisticsMasterOptions("GetBpChannelContact");

  return businessPartners.flatMap((partner) => {
    if (!Array.isArray(partner.ContactEmployees)) return [partner];
    return partner.ContactEmployees
      .filter((contact): contact is LogisticsMasterOption =>
        Boolean(contact && typeof contact === "object"),
      )
      .map((contact) => ({
        ...contact,
        CardCode: partner.CardCode,
        BPName: partner.CardName,
      }));
  });
};

export interface FactoringIndicator {
  IndicatorCode: string;
  IndicatorName: string;
}
export const getFactoringIndicators = async (): Promise<FactoringIndicator[]> => {
  try {
    const res = await apiClient.get("api/Master/GetFactoringIndicators");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    console.error("Get Factoring Indicators Error:", error);
    throw error;
  }
};

export const updateBusinessPartner = async (
  cardCode: string,
  payload: any
) => {
  try {
    const res = await apiClient.patch(
      `api/BusinessPartner/BusinessPartners/${encodeURIComponent(cardCode)}`,
      payload
    );

    return res.data;
  } catch (error: any) {
    throw error;
  }
};

export interface CustomerSeries {
  Series: number;
  Name: string;
  Prefix: string | null;
  NextNumber: number | null;
  DigitNumber: number | null;
  IsManual: string;
}

export const getCustomerSeries = async (): Promise<CustomerSeries[]> => {
  try {
    const res = await apiClient.get("api/BusinessPartner/CustomerSeries");

    const data =
      typeof res.data === "string"
        ? JSON.parse(res.data)
        : res.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.value)) return data.value;
    if (Array.isArray(data.data)) return data.data;

    return [];
  } catch (error) {
    throw error;
  }
};
