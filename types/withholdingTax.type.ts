export interface WithholdingTaxCodeLine {
  LineNum: number;
  Effectivefrom: string;
  Rate: number;
}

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
  wtAmountManuallyEdited?: boolean;
}

export interface WithholdingTaxDataLine {
  WTCode: string;
  TaxableAmount: number;
  WTAmount: number;
}
