export interface BaseInventoryDocument {
    DocType?: string;
    CardCode: string;
    CardName?: string;
    TaxDate?: string;
    Series?: string;
    GroupNum?: string;
    JrnlMemo?: string;
    Comments?: string;
    DocumentLines?: InventoryDocumentLine[];
}

export interface InventoryDocumentLine {
    ItemCode: string;
    Dscription?: string;
    Project?: string;
    AccountCode?: string;
    AccountName?: string;
    FromWhsCode?: string;
    FromBinLoc?: string;
    WhsCode?: string;
    BPLid?: number;
    ToBinLoc?: string;
    FisrtBin?: string;
    Quantity: number;
    OnHand?: number;
    CommittedQty?: number;
    OrderedQty?: number;
    ItemCost?: number;
    UoMCode?: string;
    UgpEntry?: number;
    unitMsr?: string;
    MeasureUnit?: string;
    RemainingOpenQuantity?: number;
    QtyInWhs?: any[];
    OcrCode2?: string;
    OcrCode3?: string;
    OcrCode4?: string;
    PlPaWght?: number;
    PPTaxExRe?: string;
    U_LPP2?: number;
    LineNum?: number;
    BaseType?: number;
    BaseEntry?: number;
    BaseLine?: number;
    // Base Order Qty (new column): the quantity on the base document this line
    // was drawn from (Goods Issue/Good Receipt/Inventory Transfer); blank when
    // manually created.
    BaseQuantity?: number;
    LineTotal?: number;
    SerialNumbers?: any[];
    BatchNumbers?: any[];
    ManSerNum?: string;
    ManBtchNum?: string;
    CostingCode?: string;
    CostingCode2?: string;
    CostingCode3?: string;
    CostingCode4?: string;
    CostingCode5?: string;
    COGSCostingCode?: string;
    COGSCostingCode2?: string;
    COGSCostingCode3?: string;
    COGSCostingCode4?: string;
    COGSCostingCode5?: string;
}
