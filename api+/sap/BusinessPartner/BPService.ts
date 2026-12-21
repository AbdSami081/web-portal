import apiClient from "@/lib/apiClient";

export type BusinessPartnerContactLookup = {
  InternalCode: number | string;
  Name: string;
  FirstName?: string;
  MiddleName?: string;
  LastName?: string;
  Active?: string;
};

export type BusinessPartnerLookup = {
  CardCode: string;
  CardName: string;
  CardType?: string;
  Valid?: string;
  Frozen?: string;
  ContactEmployees: BusinessPartnerContactLookup[];
};

const unwrapBusinessPartners = (input: unknown): BusinessPartnerLookup[] => {
  let value: any = input;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  for (let depth = 0; depth < 5; depth++) {
    if (Array.isArray(value)) {
      return value.filter((item) => item && item.CardCode != null).map((item) => ({
        CardCode: String(item.CardCode),
        CardName: String(item.CardName ?? ""),
        CardType: item.CardType == null ? undefined : String(item.CardType),
        Valid: item.Valid == null ? undefined : String(item.Valid),
        Frozen: item.Frozen == null ? undefined : String(item.Frozen),
        ContactEmployees: Array.isArray(item.ContactEmployees)
          ? item.ContactEmployees
              .filter((contact: any) => contact?.InternalCode != null)
              .map((contact: any) => ({
                InternalCode: contact.InternalCode,
                Name: String(contact.Name ?? [contact.FirstName, contact.MiddleName, contact.LastName].filter(Boolean).join(" ")),
                FirstName: contact.FirstName == null ? undefined : String(contact.FirstName),
                MiddleName: contact.MiddleName == null ? undefined : String(contact.MiddleName),
                LastName: contact.LastName == null ? undefined : String(contact.LastName),
                Active: contact.Active == null ? undefined : String(contact.Active),
              }))
          : [],
      }));
    }
    if (!value || typeof value !== "object") return [];
    if (value.CardCode != null) return unwrapBusinessPartners([value]);
    const nested = value.value ?? value.Value ?? value.data ?? value.Data ??
      value.businessPartners ?? value.BusinessPartners ?? value.items ?? value.Items;
    if (nested === undefined) return [];
    value = nested;
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch {
        return [];
      }
    }
  }
  return [];
};

let businessPartnerCache: BusinessPartnerLookup[] | null = null;
let businessPartnerCacheAt = 0;
let businessPartnerRequest: Promise<BusinessPartnerLookup[]> | null = null;

export const getBusinessPartners = async (): Promise<BusinessPartnerLookup[]> => {
  if (businessPartnerCache && Date.now() - businessPartnerCacheAt < 30_000) {
    return businessPartnerCache;
  }
  if (businessPartnerRequest) return businessPartnerRequest;
  businessPartnerRequest = apiClient.get("api/BusinessPartner/BusinessPartners")
    .then((response) => {
      businessPartnerCache = unwrapBusinessPartners(response.data);
      businessPartnerCacheAt = Date.now();
      return businessPartnerCache;
    })
    .finally(() => { businessPartnerRequest = null; });
  return businessPartnerRequest;
};

export const getBusinessPartnerByCode = async (cardCode: string) => {
  const code = cardCode.trim();
  if (!code) return null;
  const partners = await getBusinessPartners();
  return partners.find((partner) => partner.CardCode.trim().toLowerCase() === code.toLowerCase()) ?? null;
};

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
  Type?: string;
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
