import apiClient from "@/lib/apiClient";

export interface DistributionRule {
  FactorCode: string;
  FactorDescription: string;
  InWhichDimension?: number;
}

const PROVIDED_DISTRIBUTION_RULES: DistributionRule[] = [
  { FactorCode: "01_Sales", FactorDescription: "Sales", InWhichDimension: 1 },
  { FactorCode: "02_Dev", FactorDescription: "Development", InWhichDimension: 1 },
  { FactorCode: "03_Supp", FactorDescription: "Support", InWhichDimension: 1 },
  { FactorCode: "04_Pur", FactorDescription: "Purchase", InWhichDimension: 1 },
  { FactorCode: "05_Prod", FactorDescription: "production", InWhichDimension: 1 },
  { FactorCode: "06_Hr", FactorDescription: "Human Resource", InWhichDimension: 1 },
  { FactorCode: "Area_DEP", FactorDescription: "Department allocation on Area", InWhichDimension: 2 },
  { FactorCode: "NOE_DEP", FactorDescription: "Departm allocation on employee", InWhichDimension: 2 },
  { FactorCode: "11_App", FactorDescription: "Applications", InWhichDimension: 2 },
  { FactorCode: "12_HW", FactorDescription: "Hardware", InWhichDimension: 2 },
  { FactorCode: "NOE_LOB", FactorDescription: "LOB allocation on Employee", InWhichDimension: 2 },
  { FactorCode: "CC-Sales", FactorDescription: "Sales Department", InWhichDimension: 3 },
  { FactorCode: "CC-OPS", FactorDescription: "Operations / Service", InWhichDimension: 3 },
  { FactorCode: "CC-Admin", FactorDescription: "Admin & Finance", InWhichDimension: 3 },
  { FactorCode: "CC-AKH", FactorDescription: "Al-Khobar HQ", InWhichDimension: 4 },
  { FactorCode: "CC-RUH", FactorDescription: "Riyadh Branch", InWhichDimension: 4 },
  { FactorCode: "CC-JED", FactorDescription: "Jeddah Branch", InWhichDimension: 4 },
];

export const getDistributionRules = async (): Promise<DistributionRule[]> => {
  const response = await apiClient.get("api/Master/GetDistributionRules", { timeout: 10000 });
  const findRules = (value: any, depth = 0): DistributionRule[] | null => {
    if (depth > 6 || value == null) return null;
    if (typeof value === "string") {
      try { return findRules(JSON.parse(value), depth + 1); } catch { return null; }
    }
    if (Array.isArray(value)) {
      const rules = value.filter((item) => item && typeof item === "object" && item.FactorCode != null);
      return rules.length > 0 ? rules as DistributionRule[] : null;
    }
    if (typeof value !== "object") return null;

    const wrapperKeys = ["value", "Value", "data", "Data", "items", "Items", "results", "Results", "distributionRules", "DistributionRules"];
    for (const key of wrapperKeys) {
      if (key in value) {
        const rules = findRules(value[key], depth + 1);
        if (rules) return rules;
      }
    }
    for (const child of Object.values(value)) {
      const rules = findRules(child, depth + 1);
      if (rules) return rules;
    }
    return null;
  };

  const rules = findRules(response.data) ?? [];
 const rulesByCode = new Map<string, DistributionRule>();

for (const rule of PROVIDED_DISTRIBUTION_RULES) {
  rulesByCode.set(rule.FactorCode, rule);
}

for (const rule of rules) {
  const existingRule = rulesByCode.get(rule.FactorCode);

  rulesByCode.set(rule.FactorCode, {
    ...existingRule,
    ...rule,
    InWhichDimension:
      rule.InWhichDimension ?? existingRule?.InWhichDimension,
  });
}

return Array.from(rulesByCode.values());
};
