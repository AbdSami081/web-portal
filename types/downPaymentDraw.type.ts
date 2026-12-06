export interface OpenDownPaymentDocument {
  DocEntry: number;
  DocNum: number;
  CardCode: string;
  DocDate: string;
  NetTotal: number;
  TaxTotal: number;
  GrossTotal: number;
  OpenNet: number;
  OpenTax: number;
  OpenGross: number;
}

export interface DownPaymentDrawRow {
  DocEntry: number;
  DocNum: number;
  OpenNet: number;
  OpenTax: number;
  OpenGross: number;
  NetAmountToDraw: number;
  TaxAmountToDraw: number;
  GrossAmountToDraw: number;
}
