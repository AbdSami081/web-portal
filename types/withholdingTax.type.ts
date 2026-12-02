export interface WithholdingTaxCodeLine {
  LineNum: number;
  Effectivefrom: string;
  Rate: number;
}

// Category/BaseType/RoundingType are raw SAP Service Layer enum strings
// (e.g. "wtcc_Payment", "wtcbt_Net", "rt_CommercialValues"), not plain words -
// see lib/sap/helpers/withholdingTaxEngine.ts for the comparison/formatting helpers.
export interface WithholdingTaxCodeDefinition {
  WTCode: string;
  WTName: string;
  Category: string;
  BaseType: string;
  RoundingType: string;
  Account: string;
  Currency?: string;
  WithholdingTaxCodes_Lines: WithholdingTaxCodeLine[];
}

export interface WithholdingTaxRow {
  WTCode: string;
  WTName: string;
  Rate: number;
  EffectDate: string | null;
  BaseAmount: number;
  TaxablePercent: number;
  TaxableAmount: number;
  WTAmount: number;
  Category: string;
  BaseType: string;
  Criteria?: string;
  Rounding: string;
  Account: string;
  AccountName?: string;
  Currency?: string;
  invalidForPostingDate?: boolean;
  taxableAmountManuallyEdited?: boolean;
}

export interface WithholdingTaxDataLine {
  WTCode: string;
  TaxableAmount: number;
  WTAmount: number;
}
