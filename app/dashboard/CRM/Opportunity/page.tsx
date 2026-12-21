"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  useForm,
  useFieldArray,
  useFormContext,
  FormProvider,
  Controller,
} from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue, 
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CalendarIcon, List, Plus, Search, Trash2, FolderOpen, Eye, FolderClosed } from "lucide-react";
import { toast } from "sonner";
import { CRMDocumentLayout } from "@/components/CRM/CRMDocumentLayout";
import { CRMRecordActions } from "@/components/CRM/CRMRecordActions";
import { getBpChannelContactOptions, getBpChannelNameOptions, getBusinessPartnerByCode, getIndustries } from "@/api+/sap/BusinessPartner/BPService";
import { getAllDraftDocs, getDocumentsList } from "@/api+/sap/common/documentService";
import { getSalesPersons } from "@/api+/sap/master-data/salesPersons";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import {
  getSalesOpportunity,
  getSalesOpportunities,
  patchSalesOpportunity,
  postSalesOpportunity,
} from "@/api+/sap/crm/crmService";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { useAuth } from "@/context/authContext";
import { BusinessPartnerLookupDialog } from "@/components/CRM/BusinessPartnerLookupDialog";



type Row = Record<string, any>;

type Opportunity = {
  OpportunityType: "Sales" | "Purchasing";
  BPCode: string;
  BPName: string;
  ContactPerson: string;
  TotalAmountInvoiced: string;
  BPTerritory: string;
  SalesEmployee: string;
  Owner: string;
  DisplayInSystemCurrency: boolean;

  OpportunityName: string;
  OpportunityNo: string;
  Status: string;
  StartDate: string;
  ClosingDate: string;
  OpenActivities: string;
  ClosingPercent: string;

  PredictedClosingIn: string;
  PredictedClosingUnit: string;
  PredictedClosingDate: string;
  PotentialAmount: string;
  WeightedAmount: string;
  GrossProfitPercent: string;
  GrossProfitTotal: string;
  LevelOfInterest: string;

  BPChannelCode: string;
  BPChannelName: string;
  BPChannelContact: string;
  BusinessPartnerProject: string;
  InformationSource: string;
  Industry: string;
  Remarks: string;

  LinkedDocumentType: string;
  LinkedDocumentNumber: string;

  InterestRange: Row[];
  StageRange: Row[];
  PartnerRange: Row[];
  CompetitorRange: Row[];
  ReasonRange: Row[];
};

type OpportunityEntry = Opportunity & { id: string; docEntry?: string };
const LOCAL_OPPORTUNITY_STORAGE_KEY = "crm.opportunity.local-records.v1";

function readLocalOpportunities(): OpportunityEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_OPPORTUNITY_STORAGE_KEY) || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is OpportunityEntry =>
          item && typeof item === "object" && typeof item.OpportunityNo === "string" && !!item.OpportunityNo,
        )
      : [];
  } catch {
    return [];
  }
}

function storeLocalOpportunity(record: OpportunityEntry) {
  if (typeof window === "undefined") return;
  try {
    const byNumber = new Map(readLocalOpportunities().map((item) => [item.OpportunityNo, item]));
    byNumber.set(record.OpportunityNo, record);
    window.localStorage.setItem(LOCAL_OPPORTUNITY_STORAGE_KEY, JSON.stringify(Array.from(byNumber.values())));
  } catch {
    // Keep the API operation successful if browser storage is unavailable.
  }
}

type Column = {
  name: string;
  label: string;
  type?: "text" | "select" | "check" | "date";
  options?: { value: string; label: string }[];
  optionGroups?: string[][];
  width?: number;
  right?: boolean;
};


const STORAGE_KEY = "crm-opportunities";

const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));

const SALES_EMPLOYEES = [
  { value: "-1", label: "-No Sales Employee / Buyer-" },
  { value: "1", label: "Employee 1" },
  { value: "2", label: "Employee 2" },
  { value: "3", label: "Employee 3" },
  { value: "4", label: "Employee 4" },
];
const SOURCES = [
  { value: "1", label: "Advertisement" },
  { value: "2", label: "Referral" },
  { value: "3", label: "Website" },
  { value: "4", label: "Other" },
];
const LEVELS = opts(["Low", "Medium", "High"]);
const UNITS = opts(["Days", "Weeks", "Months"]);
const STATUSES = opts(["Open", "Won", "Lost"]);
const RELATIONSHIPS = opts(["Partner", "Owner", "Decision Maker", "Influencer"]);


const SAP_STATUS: Record<string, string> = { Open: "sos_Open", Won: "sos_Sold", Lost: "sos_Missed" };
const SAP_DOC_TYPE: Record<string, string> = {
  Quotation: "bodt_Quotation",
  Order: "bodt_Order",
  Delivery: "bodt_DeliveryNotes",
  Invoice: "bodt_Invoice",
  "Sales Quotation": "bodt_Quotation",
  "Sales Order": "bodt_Order",
  Deliveries: "bodt_DeliveryNotes",
  "Return Request": "bodt_ReturnRequest",
  Returns: "bodt_Return",
  "A/R Invoices": "bodt_Invoice",
  "A/R Credit Memos": "bodt_CreditNote",
  "A/R Down Payment": "bodt_DownPayment",
  "Purchase Request": "bodt_PurchaseRequest",
  "Purchase Quotation": "bodt_PurchaseQuotation",
  "Purchase Orders": "bodt_PurchaseOrder",
  "Goods Receipt PO": "bodt_GoodsReceiptPO",
  "Goods Return Request": "bodt_GoodsReturnRequest",
  "Goods Return": "bodt_GoodsReturn",
  "A/P Invoices": "bodt_APInvoice",
  "A/P Credit Memos": "bodt_APCreditNote",
  "Landed Costs": "bodt_LandedCosts",
  "A/P Down Payment": "bodt_APDownPayment",
  "Incoming Payments": "bodt_IncomingPayment",
  "Outgoing Payments": "bodt_OutgoingPayment",
  Deposits: "bodt_Deposit",
  "Checks for Payment": "bodt_ChecksForPayment",
  "Journal Entries": "bodt_JournalEntry",
};
const SAP_LINKED_DOC: Record<string, string> = {
  "Sales Quotation": "23",
  "Sales Order": "17",
  Deliveries: "15",
  "Return Request": "234000031",
  Returns: "16",
  "A/R Invoices": "13",
  "A/R Credit Memos": "14",
  "A/R Down Payment": "203",
  "Purchase Request": "1470000113",
  "Purchase Quotation": "54",
  "Purchase Orders": "22",
  "Goods Receipt PO": "20",
  "Goods Return Request": "234000032",
  "Goods Return": "21",
  "A/P Invoices": "18",
  "A/P Credit Memos": "19",
  "Landed Costs": "69",
  "A/P Down Payment": "204",
  "Incoming Payments": "24",
  "Outgoing Payments": "46",
  Deposits: "25",
  "Checks for Payment": "46",
  "Journal Entries": "30",
};
const NORMAL_DOCUMENT_RESOURCE: Record<string, string> = {
  "Sales Quotation": "Quotations",
  "Sales Order": "Orders",
  Deliveries: "DeliveryNotes",
  "Return Request": "ReturnRequests",
  Returns: "Returns",
  "A/R Invoices": "Invoices",
  "A/R Credit Memos": "CreditNotes",
  "A/R Down Payment": "DownPayments",
  "Purchase Request": "PurchaseRequests",
  "Purchase Quotation": "PurchaseQuotations",
  "Purchase Orders": "PurchaseOrders",
  "Goods Receipt PO": "GoodsReceiptPO",
  "Goods Return Request": "GoodsReturnRequests",
  "Goods Return": "GoodsReturns",
  "A/P Invoices": "PurchaseInvoices",
  "A/P Credit Memos": "PurchaseCreditNotes",
  "Landed Costs": "LandedCosts",
  "A/P Down Payment": "PurchaseDownPayments",
  "Incoming Payments": "IncomingPayments",
  "Outgoing Payments": "OutgoingPayments",
  Deposits: "Deposits",
  "Checks for Payment": "ChecksForPayment",
  "Journal Entries": "JournalEntries",
};
const LINKED_DOCUMENT_GROUPS = [
  ["Sales Quotation", "Sales Order", "Deliveries", "Return Request", "Returns", "A/R Invoices", "A/R Credit Memos", "A/R Down Payment"],
  ["Purchase Request", "Purchase Quotation", "Purchase Orders", "Goods Receipt PO", "Goods Return Request", "Goods Return", "A/P Invoices", "A/P Credit Memos", "Landed Costs", "A/P Down Payment"],
  ["Incoming Payments", "Outgoing Payments", "Deposits", "Checks for Payment", "Journal Entries"],
];
const DOC_TYPES = opts(LINKED_DOCUMENT_GROUPS.flat());

type DraftDocument = Record<string, any>;

const readDraftField = (record: DraftDocument, keys: string[]): string => {
  for (const key of keys) {
    const value = record?.[key];
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return "";
};

const normalizeDraftObjectType = (value: string): string => {
  const raw = value.trim().toLowerCase();
  const normalized = raw.replace(/^\s*\w+_/, "");
  if (raw.includes("purchase") && raw.includes("order")) return "22";
  if (raw.includes("purchase") && raw.includes("quotation")) return "54";
  if (raw.includes("purchase") && (raw.includes("downpayment") || raw.includes("down payment"))) return "204";
  if (raw.includes("purchase") && raw.includes("invoice")) return "18";
  if (raw.includes("purchase") && raw.includes("credit")) return "19";
  if (raw.includes("goodsreturnrequest")) return "234000032";
  if (raw.includes("goodsreturn")) return "21";
  if (raw.includes("goodsreceipt")) return "20";
  if (raw.includes("returnrequest") && raw.includes("purchase")) return "234000032";
  if (raw.includes("returnrequest")) return "234000031";
  if (raw.includes("downpayment")) return raw.includes("purchase") ? "204" : "203";
  if (raw.includes("creditnote")) return raw.includes("purchase") ? "19" : "14";
  if (raw.includes("incomingpayment")) return "24";
  if (raw.includes("outgoingpayment")) return "46";
  if (raw.includes("journal")) return "30";
  if (raw.includes("deposit")) return "25";
  if (raw.includes("landedcost")) return "69";
  if (raw.includes("purchase") && raw.includes("request")) return "1470000113";
  if (raw === "opurchaseorders" || normalized.includes("purchaseorder")) return "22";
  if (raw === "opurchasequotations" || normalized.includes("purchasequotation")) return "54";
  if (raw === "oorders" || normalized === "order" || normalized === "orders") return "17";
  if (raw === "oquotations" || normalized.includes("quotation")) return "23";
  if (raw === "odeliverynotes" || normalized.includes("delivery")) return "15";
  if (raw === "oinvoices" || normalized.includes("invoice")) return "13";
  if (["23", "bodt_quotation", "quotation", "sales quotation"].includes(value.trim().toLowerCase()) || normalized.includes("quotation")) return "23";
  if (["17", "bodt_order", "order", "sales order", "orders"].includes(raw) || normalized.includes("order")) return "17";
  if (["15", "delivery", "deliveries", "bodt_deliverynotes"].includes(value.trim().toLowerCase()) || normalized.includes("delivery")) return "15";
  if (["13", "invoice", "a/r invoice", "bodt_invoice"].includes(value.trim().toLowerCase()) || normalized.includes("invoice")) return "13";
  return value.trim();
};

const getDraftType = (record: DraftDocument) =>
  normalizeDraftObjectType(readDraftField(record, ["ObjType", "DocObjectCode", "ObjectType", "DocumentType", "ObjTypeCode"]));

const getDraftEntry = (record: DraftDocument) =>
  readDraftField(record, ["DocEntry", "DraftEntry", "DocNum", "DocumentNumber", "DocEntryNumber"]);

const getDraftNumber = (record: DraftDocument) =>
  readDraftField(record, ["DocNum", "DraftNum", "DocumentNumber", "DocEntry"]);

const formatDraftDate = (value: string) => {
  if (!value) return "";
  const date = value.slice(0, 10);
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}.${month}.${year.slice(-2)}` : value;
};



const toISO = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const parseDate = (value: string) => {
  if (!value) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const formatDisplay = (value: string) => {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  return `${d}.${m}.${y}`;
};

const daysBetween = (a: string, b: string) =>
  String(Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));

const num = (v: any): number | null => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
const sapDate = (v: string) => (v ? `${v}T00:00:00Z` : null);
const money = (n: number) => n.toFixed(2);



const EMPTY = {
  interest: { Description: "", Primary: false },
  stage: {
    StartDate: "",
    ClosingDate: "",
    SalesEmployee: "-1",
    Stage: "",
    Percentage: "0.00",
    PotentialAmount: "0.00",
    WeightedAmount: "0.00",
    ShowBPsDocs: false,
    DocumentType: "",
    DocNo: "",
    Owner: "",
  },
  partner: { Name: "", Relationship: "", RelatedBP: "", Remarks: "" },
  competitor: { Name: "", ThreatLevel: "", Remarks: "", Won: false },
  reason: { Description: "" },
};

const rows = (row: Row, count: number) => Array.from({ length: count }, () => ({ ...row }));

function makeEmptyForm(): Opportunity {
  return {
    OpportunityType: "Sales",
    BPCode: "",
    BPName: "",
    ContactPerson: "",
    TotalAmountInvoiced: "",
    BPTerritory: "",
    SalesEmployee: "",
    Owner: "",
    DisplayInSystemCurrency: false,

    OpportunityName: "",
    OpportunityNo: "",
    Status: "Open",
    StartDate: toISO(new Date()),
    ClosingDate: "",
    OpenActivities: "",
    ClosingPercent: "",

    PredictedClosingIn: "",
    PredictedClosingUnit: "Days",
    PredictedClosingDate: "",
    PotentialAmount: "0.00",
    WeightedAmount: "0.00",
    GrossProfitPercent: "0.00",
    GrossProfitTotal: "0.00",
    LevelOfInterest: "",

    BPChannelCode: "",
    BPChannelName: "",
    BPChannelContact: "",
    BusinessPartnerProject: "",
    InformationSource: "",
    Industry: "",
    Remarks: "",

    LinkedDocumentType: "",
    LinkedDocumentNumber: "",

    InterestRange: rows(EMPTY.interest, 6),
    StageRange: [{ ...EMPTY.stage, StartDate: toISO(new Date()) }, { ...EMPTY.stage }],
    PartnerRange: rows(EMPTY.partner, 1),
    CompetitorRange: rows(EMPTY.competitor, 1),
    ReasonRange: rows(EMPTY.reason, 5),
  };
}

const stage = (
  start: string, close: string, emp: string, stg: string,
  pct: number, potential: number, weighted: number,
  docNo = "", docType = ""
): Row => ({
  ...EMPTY.stage,
  StartDate: start,
  ClosingDate: close,
  SalesEmployee: emp,
  Stage: stg,
  Percentage: money(pct),
  PotentialAmount: money(potential),
  WeightedAmount: money(weighted),
  DocNo: docNo,
  DocumentType: docType,
  ShowBPsDocs: !!docNo,
});

const seed = (
  no: string, code: string, name: string, contact: string, emp: string, status: string,
  start: string, predicted: string, amount: number, weighted: number,
  gpPct: number, gpTotal: number, closePct: number, closingDate: string,
  stages: Row[], extra: Partial<Opportunity> = {}
): OpportunityEntry => ({
  ...makeEmptyForm(),
  id: `sap-${no}`,
  OpportunityNo: no,
  BPCode: code,
  BPName: name,
  ContactPerson: contact,
  SalesEmployee: emp,
  Status: status,
  StartDate: start,
  PredictedClosingDate: predicted,
  PredictedClosingIn: daysBetween(start, predicted),
  PotentialAmount: money(amount),
  WeightedAmount: money(weighted),
  GrossProfitPercent: money(gpPct),
  GrossProfitTotal: money(gpTotal),
  ClosingPercent: money(closePct),
  ClosingDate: closingDate,
  StageRange: stages,
  ...extra,
});

const SEED_OPPORTUNITIES: OpportunityEntry[] = [
  seed("31", "C60000", "SG Electronics", "12", "3", "Won", "2016-01-01", "2016-01-26", 10005, 9504.75, 77.46, 7750, 95, "2016-04-30", [
    stage("2016-01-01", "2016-01-06", "3", "1", 6, 35000, 2100),
    stage("2016-01-08", "2016-01-08", "3", "2", 20, 35000, 7000),
    stage("2016-01-11", "2016-01-11", "3", "4", 60, 10005, 6003),
    stage("2016-01-11", "2016-01-11", "3", "6", 95, 10005, 9504.75),
  ]),
  seed("32", "C70000", "Aquent Systems", "13", "3", "Lost", "2016-01-06", "2016-03-07", 100000, 80000, 60, 60000, 80, "2016-04-30", [
    stage("2016-01-06", "2016-01-06", "3", "1", 6, 100000, 6000),
    stage("2016-01-08", "2016-01-08", "3", "3", 50, 100000, 50000),
    stage("2016-01-11", "2016-01-11", "3", "5", 80, 100000, 80000),
  ]),
  seed("45", "C60000", "SG Electronics", "12", "2", "Won", "2017-01-06", "2017-01-21", 40000, 8000, 40, 16000, 20, "2018-12-31", [
    stage("2017-01-06", "2017-01-06", "4", "1", 6, 40000, 2400),
    stage("2017-01-09", "2017-01-09", "4", "2", 20, 40000, 8000),
  ]),
  seed("46", "C70000", "Aquent Systems", "13", "2", "Open", "2017-02-06", "2017-02-21", 60000, 12000, 40, 24000, 20, "", [
    stage("2017-02-06", "2017-02-06", "4", "1", 6, 60000, 3600),
    stage("2017-02-09", "2017-02-09", "4", "2", 20, 60000, 12000),
  ]),
  seed("60", "C60000", "SG Electronics", "12", "4", "Lost", "2018-04-06", "2018-04-21", 45000, 9000, 40, 18000, 20, "2018-12-31", [
    stage("2018-04-06", "2018-04-06", "3", "1", 6, 45000, 2700),
    stage("2018-04-09", "2018-04-09", "3", "2", 20, 45000, 9000),
  ]),
  seed("61", "C70000", "Aquent Systems", "13", "4", "Won", "2018-05-06", "2018-05-21", 10000, 2000, 40, 4000, 20, "2018-12-31", [
    stage("2018-05-06", "2018-05-06", "3", "1", 6, 10000, 600),
    stage("2018-05-09", "2018-05-09", "3", "2", 20, 10000, 2000),
  ]),
  seed("67", "C60000", "SG Electronics", "12", "3", "Open", "2018-11-06", "2018-11-21", 50000, 10000, 40, 20000, 20, "", [
    stage("2018-11-06", "2018-11-06", "2", "1", 6, 50000, 3000),
    stage("2018-11-09", "2018-11-09", "2", "2", 20, 50000, 10000),
  ]),
  seed("68", "C70000", "Aquent Systems", "13", "3", "Open", "2018-12-06", "2018-12-21", 88888, 17777.6, 40, 35555, 20, "", [
    stage("2018-12-06", "2018-12-06", "2", "1", 6, 88888, 5333.28),
    stage("2018-12-09", "2018-12-09", "2", "2", 20, 88888, 17777.6),
  ]),
  seed("71", "EL-C-10001", "Al-Noor Restaurants LLC", "42", "1", "Open", "2026-06-01", "2026-06-16", 199584, 119750.4, 35.22, 51984, 60, "", [
    stage("2026-06-01", "2026-06-01", "1", "1", 10, 250000, 25000),
    stage("2026-06-02", "2026-06-05", "1", "2", 20, 250000, 50000),
    stage("2026-06-08", "2026-06-12", "1", "4", 60, 199584, 119750.4, "850", "Quotation"),
  ], {
    OpportunityName: "Restaurant/Small Project",
    Industry: "1",
    LevelOfInterest: "High",
    BusinessPartnerProject: "EL-001",
    LinkedDocumentType: "Sales Quotation",
    LinkedDocumentNumber: "775",
  }),
  seed("74", "EL-C10002", "Gulf Hotels Group", "", "-1", "Open", "2026-06-30", "2026-07-15", 490600, 294360, 0, 490600, 60, "", [
    stage("2026-06-30", "2026-06-30", "-1", "1", 6, 500000, 30000),
    stage("2026-06-30", "2026-06-30", "-1", "4", 60, 490600, 294360, "853", "Quotation"),
  ], {
    OpportunityName: "Large Project",
    Industry: "1",
    LevelOfInterest: "High",
    BusinessPartnerProject: "EL-003",
    LinkedDocumentType: "Sales Quotation",
    LinkedDocumentNumber: "776",
  }),
];

const API_STATUS: Record<string, string> = {
  sos_Open: "Open",
  sos_Sold: "Won",
  sos_Missed: "Lost",
};

const API_LINKED_DOCUMENT_TYPE: Record<string, string> = {
  "23": "Sales Quotation",
  "17": "Sales Order",
  "15": "Deliveries",
  "234000031": "Return Request",
  "16": "Returns",
  "13": "A/R Invoices",
  "14": "A/R Credit Memos",
  "203": "A/R Down Payment",
};

const padOpportunityRows = (rows: Row[], count: number, emptyRow: Row): Row[] =>
  rows.length >= count
    ? rows
    : [...rows, ...Array.from({ length: count - rows.length }, () => ({ ...emptyRow }))];

function mapApiOpportunity(raw: Record<string, any>, index = 0): OpportunityEntry {
  const opportunityNo = String(
    raw.SequentialNo ?? raw.OpportunityNo ?? raw.SequenceNo ?? raw.Code ?? index + 1,
  );
  const startDate = String(raw.StartDate ?? "").split("T")[0];
  const predictedClosingDate = String(raw.PredictedClosingDate ?? raw.PredictedClosingDate ?? "").split("T")[0];
  const closingDate = String(raw.ClosingDate ?? "").split("T")[0];
  const closingType = raw.ClosingType;
  const stageLines = Array.isArray(raw.SalesOpportunitiesLines)
    ? raw.SalesOpportunitiesLines
    : [];
  const stageRange = padOpportunityRows(
    stageLines.map((line: Record<string, any>) => ({
      ...EMPTY.stage,
      StartDate: String(line.StartDate ?? "").split("T")[0],
      ClosingDate: String(line.ClosingDate ?? "").split("T")[0],
      SalesEmployee: line.SalesPerson != null ? String(line.SalesPerson) : "-1",
      Stage: line.StageKey != null ? String(line.StageKey) : "",
      Percentage: money(Number(line.PercentageRate ?? 0)),
      PotentialAmount: money(Number(line.MaxLocalTotal ?? raw.MaxLocalTotal ?? 0)),
      WeightedAmount: money(Number(line.WeightedAmountLocal ?? 0)),
      ShowBPsDocs: line.DocumentCheckbox === "tYES" || line.DocumentCheckbox === true,
      DocumentType: Object.entries(SAP_DOC_TYPE).find(([, sapValue]) => sapValue === line.DocumentType)?.[0] ?? "",
      DocNo: line.DocumentNumber != null ? String(line.DocumentNumber) : "",
      Owner: "",
    })),
    2,
    EMPTY.stage,
  );

  const interestRows = Array.isArray(raw.SalesOpportunitiesInterests)
    ? raw.SalesOpportunitiesInterests
    : [];
  const partnerRows = Array.isArray(raw.SalesOpportunitiesPartners)
    ? raw.SalesOpportunitiesPartners
    : [];
  const competitorRows = Array.isArray(raw.SalesOpportunitiesCompetition)
    ? raw.SalesOpportunitiesCompetition
    : [];
  const reasonRows = Array.isArray(raw.SalesOpportunitiesReasons)
    ? raw.SalesOpportunitiesReasons
    : [];

  return {
    ...makeEmptyForm(),
    id: `sap-${opportunityNo}`,
    docEntry: raw.DocEntry != null ? String(raw.DocEntry) : undefined,
    OpportunityType: raw.OpportunityType === "boOpPurchasing" ? "Purchasing" : "Sales",
    BPCode: raw.CardCode != null ? String(raw.CardCode) : "",
    BPName: raw.CustomerName != null ? String(raw.CustomerName) : "",
    ContactPerson: raw.ContactPerson != null ? String(raw.ContactPerson) : "",
    TotalAmountInvoiced: "",
    BPTerritory: raw.Territory != null ? String(raw.Territory) : "",
    SalesEmployee: raw.SalesPerson != null ? String(raw.SalesPerson) : "",
    Owner: raw.UserSignature != null ? String(raw.UserSignature) : "",

    OpportunityName: raw.OpportunityName != null ? String(raw.OpportunityName) : "",
    OpportunityNo: opportunityNo,
    Status: API_STATUS[String(raw.Status)] ?? "Open",
    StartDate: startDate,
    ClosingDate: closingDate,
    OpenActivities: "",
    ClosingPercent: raw.ClosingPercentage != null ? money(Number(raw.ClosingPercentage)) : "",

    PredictedClosingIn: startDate && predictedClosingDate ? daysBetween(startDate, predictedClosingDate) : "",
    PredictedClosingUnit: closingType === "sos_Weeks" ? "Weeks" : closingType === "sos_Months" ? "Months" : "Days",
    PredictedClosingDate: predictedClosingDate,
    PotentialAmount: money(Number(raw.MaxLocalTotal ?? raw.TotalAmountLocal ?? 0)),
    WeightedAmount: money(Number(raw.WeightedSumLC ?? 0)),
    GrossProfitPercent: money(Number(raw.GrossProfit ?? 0)),
    GrossProfitTotal: money(Number(raw.GrossProfitTotalLocal ?? 0)),
    LevelOfInterest: raw.InterestLevel === 1 ? "Low" : raw.InterestLevel === 2 ? "Medium" : raw.InterestLevel === 3 ? "High" : "",

    BPChannelCode: raw.BPChanelCode != null ? String(raw.BPChanelCode) : "",
    BPChannelName: raw.BPChanelName != null ? String(raw.BPChanelName) : "",
    BPChannelContact: raw.BPChannelContact != null ? String(raw.BPChannelContact) : "",
    BusinessPartnerProject: raw.ProjectCode != null ? String(raw.ProjectCode) : "",
    InformationSource: raw.Source != null ? String(raw.Source) : "",
    Industry: raw.Industry != null ? String(raw.Industry) : "",
    Remarks: raw.Remarks != null ? String(raw.Remarks) : "",

    LinkedDocumentType: API_LINKED_DOCUMENT_TYPE[String(raw.LinkedDocumentType)] ?? "",
    LinkedDocumentNumber: raw.LinkedDocumentNumber != null ? String(raw.LinkedDocumentNumber) : "",

    InterestRange: padOpportunityRows(
      interestRows.map((row: Record<string, any>) => ({
        Description: row.Interest ?? row.Description ?? "",
        Primary: row.PrimaryInterest === "tYES" || row.Primary === true,
      })),
      6,
      EMPTY.interest,
    ),
    StageRange: stageRange,
    PartnerRange: padOpportunityRows(
      partnerRows.map((row: Record<string, any>) => ({
        Name: row.PartnerName ?? row.Name ?? "",
        Relationship: row.Relationship ?? "",
        RelatedBP: row.RelatedBP ?? "",
        Remarks: row.Remarks ?? "",
      })),
      1,
      EMPTY.partner,
    ),
    CompetitorRange: padOpportunityRows(
      competitorRows.map((row: Record<string, any>) => ({
        Name: row.CompetitorName ?? row.Name ?? "",
        ThreatLevel: row.ThreatLevel ?? "",
        Remarks: row.Remarks ?? "",
        Won: row.Won === "tYES" || row.Won === true,
      })),
      1,
      EMPTY.competitor,
    ),
    ReasonRange: padOpportunityRows(
      reasonRows.map((row: Record<string, any>) => ({
        Description: row.Reason ?? row.Description ?? "",
      })),
      5,
      EMPTY.reason,
    ),
  };
}

function buildPayload(f: Opportunity) {
  const enteredStages = f.StageRange.filter((stage) => stage.Stage || stage.StartDate);
  const stageAmounts = enteredStages.map((stage) => num(stage.PotentialAmount) ?? 0);
  const potentialAmount = Math.max(num(f.PotentialAmount) ?? 0, ...stageAmounts);
  const contactPerson = num(f.ContactPerson);
  const stages = enteredStages.length
    ? enteredStages
    : [{
        ...EMPTY.stage,
        StartDate: f.StartDate,
        ClosingDate: f.ClosingDate || f.PredictedClosingDate,
        SalesEmployee: f.SalesEmployee || "-1",
        Stage: "1",
        Percentage: f.ClosingPercent || "0.00",
        PotentialAmount: String(potentialAmount),
      }];

  return {
    CardCode: f.BPCode || null,
    SalesPerson: num(f.SalesEmployee) ?? -1,
    ...(contactPerson != null && contactPerson > 0 ? { ContactPerson: contactPerson } : {}),
    StartDate: sapDate(f.StartDate),
    PredictedClosingDate: sapDate(f.PredictedClosingDate),
    MaxLocalTotal: potentialAmount,
    Remarks: f.Remarks || null,
    Status: SAP_STATUS[f.Status] ?? "sos_Open",
    OpportunityName: f.OpportunityName || null,
    ClosingType: f.PredictedClosingUnit === "Weeks"
      ? "sos_Weeks"
      : f.PredictedClosingUnit === "Months"
        ? "sos_Months"
        : "sos_Days",
    OpportunityType: f.OpportunityType === "Purchasing" ? "boOpPurchasing" : "boOpSales",
    SalesOpportunitiesLines: stages.map((stage, index) => {
      const stageAmount = num(stage.PotentialAmount) ?? 0;
      return {
        SalesPerson: num(stage.SalesEmployee) ?? -1,
        StartDate: sapDate(stage.StartDate || f.StartDate),
        ClosingDate: sapDate(stage.ClosingDate || f.ClosingDate),
        StageKey: num(stage.Stage) ?? 1,
        PercentageRate: num(stage.Percentage) ?? 0,
        MaxLocalTotal: stageAmount > 0 ? stageAmount : potentialAmount,
        Remarks: f.Remarks || null,
        Contact: "tNO",
        Status: f.Status === "Open" && index === stages.length - 1 ? "so_Open" : "so_Closed",
        DocumentType: SAP_DOC_TYPE[stage.DocumentType] ?? "bodt_MinusOne",
      };
    }),
  };
}


function FieldRow({ label, labelWidth = "160px", children }: { label: string; labelWidth?: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-2" style={{ gridTemplateColumns: `${labelWidth} 1fr` }}>
      <label className="text-sm">{label}</label>
      {children}
    </div>
  );
}

function DatePicker({
  value, onChange, className, flat, disabled,
}: { value: string; onChange: (v: string) => void; className?: string; flat?: boolean; disabled?: boolean }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          disabled={disabled}
          variant={flat ? "ghost" : "outline"}
          className={cn(
            "h-7 justify-start px-2 font-normal",
            flat && "h-6 w-full rounded-none border-0 bg-transparent px-1 text-[13px] shadow-none hover:bg-transparent",
            className
          )}
        >
          {!flat && <CalendarIcon className="mr-1.5 h-3.5 w-3.5 shrink-0" />}
          <span className="truncate">{formatDisplay(value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={parseDate(value)} onSelect={(d) => onChange(d ? toISO(d) : "")} />
      </PopoverContent>
    </Popover>
  );
}

function TextField({
  label, name, labelWidth, width = "w-56", readOnly, right, options, onBlur,
}: { label: string; name: string; labelWidth?: string; width?: string; readOnly?: boolean; right?: boolean; options?: any; onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void }) {
  const { register } = useFormContext();
  const settings = getFieldSettings(97, "headerFieds", name);
  if (settings.visible === false) return null;
  const field = register(name as any, options);
  return (
    <FieldRow label={label} labelWidth={labelWidth}>
      <Input
        {...field}
        onBlur={(event) => {
          void field.onBlur(event);
          onBlur?.(event);
        }}
        readOnly={readOnly}
        disabled={settings.enable === false}
        className={cn("h-7", width, readOnly && "bg-muted", right && "text-right")}
      />
    </FieldRow>
  );
}

function SelectField({
  label, name, options, labelWidth, width = "w-56",
}: { label: string; name: string; options: { value: string; label: string }[]; labelWidth?: string; width?: string }) {
  const { control } = useFormContext();
  const settings = getFieldSettings(97, "headerFieds", name);
  if (settings.visible === false) return null;
  return (
    <FieldRow label={label} labelWidth={labelWidth}>
      <Controller
        control={control}
        name={name as any}
        render={({ field }) => (
          <Select value={field.value || undefined} onValueChange={field.onChange} disabled={settings.enable === false}>
            <SelectTrigger className={cn("h-7", width)} disabled={settings.enable === false}>
              <SelectValue placeholder="" />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </FieldRow>
  );
}

function DateField({ label, name, labelWidth, width = "w-56" }: { label: string; name: string; labelWidth?: string; width?: string }) {
  const { control } = useFormContext();
  const settings = getFieldSettings(97, "headerFieds", name);
  if (settings.visible === false) return null;
  return (
    <FieldRow label={label} labelWidth={labelWidth}>
      <Controller
        control={control}
        name={name as any}
        render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} className={width} disabled={settings.enable === false} />}
      />
    </FieldRow>
  );
}


function FieldArrayTable({
  name, title, columns, emptyRow, exclusiveCheck, minWidth,
}: {
  name: string;
  title: string;
  columns: Column[];
  emptyRow: Row;
  exclusiveCheck?: string; 
  minWidth?: number;
}) {
  const { control, register, setValue, getValues } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: name as any });

  const cellClass = "h-6 rounded-none border-0 bg-transparent px-1 text-[13px] focus-visible:ring-0";

  return (
    <div className="min-w-0 rounded-md border bg-white">
      <div className="flex items-center justify-between border-b bg-muted px-3 py-2">
        <span className="text-sm font-semibold">{title}</span>
        <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => append({ ...emptyRow })}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Add Row
        </Button>
      </div>

      <div className="max-h-[400px] overflow-auto">
        <table className="w-full border-collapse text-sm" style={{ minWidth }}>
          <thead className="sticky top-0">
            <tr className="bg-[#1f1f1f] text-left font-semibold text-white">
              <th className="w-10 border px-2 py-2 text-center">#</th>
              {columns.map((c) => (
                <th key={c.name} className="border px-2 py-2" style={{ minWidth: c.width }}>{c.label}</th>
              ))}
              <th className="w-9 border px-1 py-2" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, idx) => (
              <tr key={field.id} className="hover:bg-muted/50">
                <td className="border px-2 py-1 text-center text-muted-foreground">{idx + 1}</td>

                {columns.map((col) => {
                  const path = `${name}.${idx}.${col.name}` as any;
                  return (
                    <td key={col.name} className={cn("border px-1 py-0.5", col.type === "check" && "text-center")}>
                      {col.type === "date" && (
                        <Controller
                          control={control}
                          name={path}
                          render={({ field: f }) => <DatePicker flat value={f.value} onChange={f.onChange} />}
                        />
                      )}

                      {col.type === "select" && (
                        <Controller
                          control={control}
                          name={path}
                          render={({ field: f }) => (
                            <Select value={f.value || undefined} onValueChange={f.onChange}>
                              <SelectTrigger className="h-6 rounded-none border-0 bg-transparent px-1 text-[13px] shadow-none focus:ring-0">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {col.optionGroups
                                  ? col.optionGroups.map((group, groupIndex) => (
                                      <React.Fragment key={`${col.name}-group-${groupIndex}`}>
                                        {groupIndex > 0 && <SelectSeparator />}
                                        {group.map((option) => (
                                          <SelectItem key={option} value={option}>{option}</SelectItem>
                                        ))}
                                      </React.Fragment>
                                    ))
                                  : col.options!.map((option) => (
                                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                    ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      )}

                      {col.type === "check" && (
                        <Controller
                          control={control}
                          name={path}
                          render={({ field: f }) => (
                            <Checkbox
                              checked={!!f.value}
                              className="border-gray-500"
                              onCheckedChange={(checked) => {
                                if (exclusiveCheck === col.name) {
                                  // untick every other row first
                                  getValues(name).forEach((_: any, i: number) =>
                                    setValue(`${name}.${i}.${col.name}` as any, false)
                                  );
                                }
                                f.onChange(Boolean(checked));
                              }}
                            />
                          )}
                        />
                      )}

                      {(!col.type || col.type === "text") && (
                        <Input {...register(path)} className={cn(cellClass, col.right && "text-right")} />
                      )}
                    </td>
                  );
                })}

                <td className="border px-1 py-1 text-center">
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => remove(idx)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


const INTEREST_COLUMNS: Column[] = [
  { name: "Description", label: "Description" },
  { name: "Primary", label: "Primary", type: "check", width: 80 },
];

const STAGE_COLUMNS: Column[] = [
  { name: "StartDate", label: "Start Date", type: "date", width: 115 },
  { name: "ClosingDate", label: "Closing Date", type: "date", width: 115 },
  { name: "SalesEmployee", label: "Sales Employee", type: "select", options: SALES_EMPLOYEES, width: 200 },
  { name: "Stage", label: "Stage", width: 60 },
  { name: "Percentage", label: "%", right: true, width: 70 },
  { name: "PotentialAmount", label: "Potential Amount", right: true, width: 130 },
  { name: "WeightedAmount", label: "Weighted Amount", right: true, width: 130 },
  { name: "ShowBPsDocs", label: "Show BPs Docs", type: "check", width: 90 },
  { name: "DocumentType", label: "Document Type", type: "select", options: DOC_TYPES, optionGroups: LINKED_DOCUMENT_GROUPS, width: 130 },
  { name: "DocNo", label: "Doc. No.", width: 90 },
  { name: "Owner", label: "Owner", width: 100 },
];

const PARTNER_COLUMNS: Column[] = [
  { name: "Name", label: "Name" },
  { name: "Relationship", label: "Relationship", type: "select", options: RELATIONSHIPS },
  { name: "RelatedBP", label: "Related BP" },
  { name: "Remarks", label: "Remarks" },
];

const COMPETITOR_COLUMNS: Column[] = [
  { name: "Name", label: "Name" },
  { name: "ThreatLevel", label: "Threat Level", type: "select", options: LEVELS },
  { name: "Remarks", label: "Remarks" },
  { name: "Won", label: "Won", type: "check", width: 70 },
];

const REASON_COLUMNS: Column[] = [{ name: "Description", label: "Description" }];

const TABS = [
  ["potential", "Potential"],
  ["general", "General"],
  ["stages", "Stages"],
  ["partners", "Partners"],
  ["competitors", "Competitors"],
  ["summary", "Summary"],
  ["attachments", "Attachments"],
];



type Attachment = { id: number; FileName: string; Date: string; FreeText: string; CopyToTarget: boolean; file: File };

function AttachmentsTab() {
  const [items, setItems] = useState<Attachment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const update = (id: number, patch: Partial<Attachment>) =>
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = Date.now();
    setItems((prev) => [...prev, { id, FileName: file.name, Date: toISO(new Date()), FreeText: "", CopyToTarget: false, file }]);
    setSelectedId(id);
    e.target.value = "";
    toast.success("Attachment added.");
  };

  const display = () => {
    const a = items.find((x) => x.id === selectedId);
    if (!a) return toast.error("Please select an attachment to display.");
    window.open(URL.createObjectURL(a.file), "_blank", "noopener,noreferrer");
  };

  const remove = () => {
    if (selectedId == null) return toast.error("Please select an attachment to delete.");
    setItems((prev) => prev.filter((a) => a.id !== selectedId));
    setSelectedId(null);
    toast.info("Attachment deleted.");
  };

  return (
    <div className="rounded-md border bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-sm">
          <thead>
            <tr className="bg-[#1f1f1f] text-left text-xs font-semibold uppercase tracking-wide text-white">
              <th className="w-10 px-3 py-3 text-center">#</th>
              <th className="px-3 py-3">File Name</th>
              <th className="px-3 py-3">Attachment Date</th>
              <th className="px-3 py-3">Free Text</th>
              <th className="px-3 py-3 text-center">Copy to Target</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-16">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <FolderClosed className="h-10 w-10 opacity-30" />
                    <span className="text-xs font-medium uppercase tracking-wide">No Attachments Found</span>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((a, idx) => (
                <tr
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={cn("cursor-pointer hover:bg-muted/50", selectedId === a.id && "bg-muted")}
                >
                  <td className="border-b px-3 py-2 text-center text-muted-foreground">{idx + 1}</td>
                  <td className="border-b px-3 py-2 text-xs font-semibold">{a.FileName}</td>
                  <td className="border-b px-3 py-2 text-xs text-muted-foreground">{a.Date}</td>
                  <td className="border-b px-2 py-1" onClick={(e) => e.stopPropagation()}>
                    <Input
                      value={a.FreeText}
                      onChange={(e) => update(a.id, { FreeText: e.target.value })}
                      placeholder="Add comments..."
                      className="h-7 rounded-none border-0 border-b bg-transparent px-1 focus-visible:ring-0"
                    />
                  </td>
                  <td className="border-b px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={a.CopyToTarget} onCheckedChange={(v) => update(a.id, { CopyToTarget: !!v })} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <input ref={fileRef} type="file" className="hidden" onChange={onFile} />

      <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
        <Button type="button" variant="outline" size="sm" className="h-8 rounded-full" onClick={() => fileRef.current?.click()}>
          <FolderOpen className="mr-1 h-4 w-4 text-amber-500" /> Browse
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-8 rounded-full" disabled={selectedId == null} onClick={display}>
          <Eye className="mr-1 h-4 w-4 text-blue-500" /> Display
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-8 rounded-full" disabled={selectedId == null} onClick={remove}>
          <Trash2 className="mr-1 h-4 w-4 text-red-500" /> Delete
        </Button>
      </div>
    </div>
  );
}

export default function OpportunityPage() {
  const { user } = useAuth();
  const methods = useForm<Opportunity>({ defaultValues: makeEmptyForm() });
  const { register, handleSubmit, reset, getValues, setValue, watch } = methods;
  const currentUserName = user?.fullName || user?.userName || "";
  const displayOpportunityOwner = (owner: string) =>
    user?.sapUserId != null && String(owner) === String(user.sapUserId) ? currentUserName : owner;
  const selectedDocumentType = watch("LinkedDocumentType");
  const currentBPCode = watch("BPCode");

  
  const [opportunities, setOpportunities] = useState<OpportunityEntry[]>([]);
  const [searchValue, setSearchValue] = useState("");

  
  const [listOpen, setListOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [selectedNo, setSelectedNo] = useState<string | null>(null);
  const [isExistingDocument, setIsExistingDocument] = useState(false);
  const [isBusinessPartnerPickerOpen, setIsBusinessPartnerPickerOpen] = useState(false);

  useEffect(() => {
    if (currentUserName && !isExistingDocument) setValue("Owner", currentUserName);
  }, [currentUserName, isExistingDocument, setValue]);

  
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [payloadText, setPayloadText] = useState("");
  const [contactOptions, setContactOptions] = useState<
    { value: string; label: string; cardCode: string }[]
  >([]);
  const [industryOptions, setIndustryOptions] = useState<{ value: string; label: string }[]>([]);
  const [bpChannelNameOptions, setBpChannelNameOptions] = useState<{ value: string; label: string; code: string }[]>([]);
  const [salesPersonOptions, setSalesPersonOptions] = useState<{ value: string; label: string }[]>(SALES_EMPLOYEES);
  const contactPersonOptions = currentBPCode
    ? contactOptions.filter((option) => option.cardCode === currentBPCode.trim())
    : [];

  const resolveBusinessPartnerName = async (code: string) => {
    const normalizedCode = code.trim();
    if (!normalizedCode) {
      setValue("BPName", "");
      return null;
    }
    try {
      const partner = await getBusinessPartnerByCode(normalizedCode);
      if (!partner) {
        setValue("BPName", "");
        return null;
      }
      setValue("BPCode", partner.CardCode);
      setValue("BPName", partner.CardName);
      return partner;
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Business Partners could not be loaded.");
      return null;
    }
  };

  const handleChooseBusinessPartner = (
    partner: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerLookup,
    contact: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerContactLookup | null,
  ) => {
    setValue("BPCode", partner.CardCode);
    setValue("BPName", partner.CardName);
    if (contact) {
      const contactValue = String(contact.InternalCode);
      setValue("ContactPerson", contactValue);
      setContactOptions((current) => [
        ...current.filter((option) => !(option.cardCode === partner.CardCode && option.value === contactValue)),
        { value: contactValue, label: contact.Name, cardCode: partner.CardCode },
      ]);
    } else {
      setValue("ContactPerson", "");
    }
  };

  const [linkDraft, setLinkDraft] = useState(false);
  const [showDocumentsRelatedToBP, setShowDocumentsRelatedToBP] = useState(true);
  const [draftDocuments, setDraftDocuments] = useState<DraftDocument[]>([]);
  const [normalDocuments, setNormalDocuments] = useState<DraftDocument[]>([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [linkedDocumentOpen, setLinkedDocumentOpen] = useState(false);
  const [documentSearch, setDocumentSearch] = useState("");
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getBpChannelContactOptions(), getIndustries(), getBpChannelNameOptions(), getSalesPersons()])
      .then(([contacts, industries, channels, salesPersons]) => {
        if (!active) return;
        setContactOptions(contacts.flatMap((contact) => {
          const internalCode = Number(contact.InternalCode);
          const personCode = Number(contact.ContactPersonCode);
          const value =
            Number.isFinite(internalCode) && internalCode > 0
              ? String(internalCode)
              : Number.isFinite(personCode) && personCode > 0
                ? String(personCode)
                : "";
          const label = [contact.FirstName, contact.MiddleName, contact.LastName].filter(Boolean).join(" ") || String(contact.Name ?? contact.ContactPersonCode ?? value);
          const cardCode = String(contact.CardCode ?? "").trim();
          return value && cardCode ? [{ value, label, cardCode }] : [];
        }));
        setIndustryOptions(industries.map((industry) => ({
          value: String(industry.IndustryCode),
          label: industry.IndustryDescription || industry.IndustryName,
        })));
        setBpChannelNameOptions(channels.flatMap((channel) => {
          const rawName = channel.BPChannelName ?? channel.ChannelName ?? channel.Name ?? channel.ChannelBPName ?? channel.CardName ?? channel.ChannelBP;
          if (rawName == null || !String(rawName).trim()) return [];
          const label = String(rawName).trim();
          const rawCode = channel.BPChannelCode ?? channel.ChannelCode ?? channel.Code ?? channel.ChannelBPCode ?? channel.CardCode ?? channel.AbsEntry ?? label;
          return [{ value: label, label, code: String(rawCode) }];
        }));
        if (salesPersons.length) {
          setSalesPersonOptions(salesPersons.map((person) => ({
            value: String(person.SalesEmployeeCode),
            label: person.SalesEmployeeName,
          })));
        }
      })
      .catch((error) => console.error("Load Opportunity master data Error:", error));
    return () => { active = false; };
  }, []);

  
  useEffect(() => {
    let cancelled = false;
    const localOpportunities = readLocalOpportunities();
    if (localOpportunities.length) setOpportunities(localOpportunities);
    const loadOpportunities = async () => {
      try {
        const apiOpportunities = await getSalesOpportunities();
        if (cancelled) return;
        const mapped = apiOpportunities.map((opportunity: Record<string, unknown>, index: number) =>
          mapApiOpportunity(opportunity as Record<string, any>, index),
        );
        const byNumber = new Map(mapped.map((opportunity) => [opportunity.OpportunityNo, opportunity]));
        localOpportunities.forEach((opportunity) => byNumber.set(opportunity.OpportunityNo, opportunity));
        setOpportunities(Array.from(byNumber.values()));
      } catch (error) {
        if (cancelled) return;
        setOpportunities(localOpportunities);
        toast.error(getSapErrorMessage(error) || "Sales opportunities could not be loaded from the API.");
      }
    };
    void loadOpportunities();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadDraftDocuments = async () => {
    try {
      setDraftLoading(true);
      const response = await getAllDraftDocs();
      console.log("Draft Documents API Response:", response);
      setDraftDocuments(Array.isArray(response) ? response : []);
      return Array.isArray(response) ? response : [];
    } catch (error) {
      console.error("Draft Documents API Error:", error);
      toast.error("Failed to load draft documents.");
      setDraftDocuments([]);
      return [];
    } finally {
      setDraftLoading(false);
    }
  };

  const loadNormalDocuments = async () => {
    try {
      setDraftLoading(true);
      const resource = NORMAL_DOCUMENT_RESOURCE[selectedDocumentType];
      if (!resource) {
        setNormalDocuments([]);
        return [];
      }
      const response = await getDocumentsList(resource, 0, 100);
      setNormalDocuments(Array.isArray(response) ? response : []);
      return Array.isArray(response) ? response : [];
    } catch (error) {
      console.error("Documents API Error:", error);
      toast.error("Failed to load documents.");
      setNormalDocuments([]);
      return [];
    } finally {
      setDraftLoading(false);
    }
  };

  const openDraftDocumentSelection = async () => {
    if (!selectedDocumentType) {
      toast.info("Select a Document Type first.");
      return;
    }
    setDocumentSearch("");
    setSelectedDraftId(null);
    setLinkedDocumentOpen(true);
    if (linkDraft) await loadDraftDocuments();
    else await loadNormalDocuments();
  };

  const activeDocuments = linkDraft ? draftDocuments : normalDocuments;
  const filteredDraftDocuments = activeDocuments.filter((record) => {
    const expectedType = SAP_LINKED_DOC[selectedDocumentType] ?? "";
    const actualType = getDraftType(record);
    const matchesType = !linkDraft || !actualType || !expectedType || actualType === expectedType;
    const bpCode = readDraftField(record, ["CardCode", "BPCode", "BusinessPartnerCode"]);
    const matchesBP = !showDocumentsRelatedToBP || !currentBPCode || bpCode === currentBPCode;
    const query = documentSearch.trim().toLowerCase();
    const searchable = [
      getDraftNumber(record),
      bpCode,
      readDraftField(record, ["CardName", "BPName", "BusinessPartnerName"]),
      readDraftField(record, ["Comments", "Remarks", "JournalMemo", "JrnlMemo"]),
      readDraftField(record, ["DocDate", "DocumentDate", "TaxDate"]),
      readDraftField(record, ["DocDueDate", "DueDate"]),
    ];
    return matchesType && matchesBP && (!query || searchable.some((value) => value.toLowerCase().includes(query)));
  });
  const selectedLinkedDocument = filteredDraftDocuments.find((record, index) =>
    (getDraftEntry(record) || String(index)) === selectedDraftId,
  );

  const chooseDraftDocument = (record?: DraftDocument) => {
    const selected = record ?? filteredDraftDocuments.find((item) => getDraftEntry(item) === selectedDraftId);
    if (!selected) {
      toast.error("Select a draft document first.");
      return;
    }
    const documentNumber = getDraftNumber(selected);
    if (!documentNumber) {
      toast.error("Selected draft does not contain a document number. Check the API response fields.");
      return;
    }
    setValue("LinkedDocumentNumber", documentNumber, { shouldDirty: true, shouldValidate: true });
    setLinkedDocumentOpen(false);
    toast.success(linkDraft ? "Draft document selected." : "Document selected.");
  };

  const showPayload = (data: Opportunity) => {
    setPayloadText(JSON.stringify(buildPayload(data), null, 2));
    setPayloadOpen(true);
  };
  // console.log(OpportunityPage.name, "rendered");

  const nextNumber = () => {
    const used = new Set(opportunities.map((o) => Number(o.OpportunityNo)));
    let n = 1;
    while (used.has(n)) n++;
    return String(n);
  };

  const onValid = async (data: Opportunity) => {
    const bpCode = data.BPCode.trim();
    if (bpCode) {
      const matchingBusinessPartner = await resolveBusinessPartnerName(bpCode);
      if (!matchingBusinessPartner) {
        toast.error(`Business Partner "${bpCode}" was not found or is no longer active. Select an existing Business Partner.`);
        return;
      }
      data = { ...data, BPCode: matchingBusinessPartner.CardCode, BPName: matchingBusinessPartner.CardName };
      setValue("BPCode", matchingBusinessPartner.CardCode);
      setValue("BPName", matchingBusinessPartner.CardName);
    }

    const existing = isExistingDocument
      ? opportunities.find((o) => o.OpportunityNo === data.OpportunityNo)
      : undefined;
    const contactPerson = num(data.ContactPerson);
    if (
      contactPerson != null &&
      contactPerson > 0 &&
      !contactOptions.some(
        (option) =>
          option.value === String(contactPerson) &&
          option.cardCode === data.BPCode.trim(),
      )
    ) {
      toast.error("Select a Contact Person that belongs to the Business Partner.");
      return;
    }

    const potentialAmount = Math.max(
      num(data.PotentialAmount) ?? 0,
      ...data.StageRange.map((stage) => num(stage.PotentialAmount) ?? 0),
    );
    if (potentialAmount <= 0) {
      toast.error("Potential Amount must be greater than 0.");
      return;
    }

    const number = existing?.OpportunityNo || nextNumber();
    const existingNumbers = new Set(opportunities.map((opportunity) => opportunity.OpportunityNo));
    const record: OpportunityEntry = existing
      ? { ...data, OpportunityNo: number, id: existing.id, docEntry: existing.docEntry }
      : { ...data, OpportunityNo: number, id: `c-${Date.now()}` };
    const payload = buildPayload(record);

    setPayloadText(JSON.stringify(payload, null, 2));

    try {
      const response = existing
        ? await patchSalesOpportunity(existing.docEntry || number, payload)
        : await postSalesOpportunity(payload);
      const responseRecord =
        response && typeof response === "object" && !Array.isArray(response)
          ? response as Record<string, unknown>
          : {};
      let savedNumber = String(
        responseRecord.SequentialNo ??
        responseRecord.OpportunityNo ??
        responseRecord.SequenceNo ??
        responseRecord.Code ??
        (existing ? number : ""),
      );

      let refreshed: OpportunityEntry[] | undefined;
      try {
        const apiOpportunities = await getSalesOpportunities();
        refreshed = apiOpportunities.map((opportunity: Record<string, unknown>, index: number) =>
          mapApiOpportunity(opportunity as Record<string, any>, index),
        );
        if (!savedNumber && !existing) {
          const matchingNewRecords = refreshed.filter((opportunity) =>
            !existingNumbers.has(opportunity.OpportunityNo) &&
            opportunity.OpportunityName === record.OpportunityName &&
            opportunity.BPCode === record.BPCode &&
            opportunity.StartDate === record.StartDate,
          );
          if (matchingNewRecords.length === 1) {
            savedNumber = matchingNewRecords[0].OpportunityNo;
          }
        }
      } catch (refreshError) {
        toast.warning(`Opportunity saved, but the list could not be refreshed: ${getSapErrorMessage(refreshError)}`);
      }

      if (!savedNumber) {
        if (refreshed) setOpportunities(refreshed);
        toast.error("Opportunity was saved, but the API did not return its Opportunity No. Refresh the list before editing it.");
        return;
      }
      const savedRecord: OpportunityEntry = {
        ...(refreshed?.find((opportunity) => opportunity.OpportunityNo === savedNumber) ?? record),
        ...record,
        OpportunityNo: savedNumber,
        id: refreshed?.find((opportunity) => opportunity.OpportunityNo === savedNumber)?.id ?? record.id,
        docEntry: refreshed?.find((opportunity) => opportunity.OpportunityNo === savedNumber)?.docEntry ?? record.docEntry,
      };
      storeLocalOpportunity(savedRecord);
      setOpportunities((current) => {
        const byNumber = new Map((refreshed ?? current).map((opportunity) => [opportunity.OpportunityNo, opportunity]));
        current.forEach((opportunity) => {
          if (!byNumber.has(opportunity.OpportunityNo)) byNumber.set(opportunity.OpportunityNo, opportunity);
        });
        byNumber.set(savedNumber, savedRecord);
        return Array.from(byNumber.values());
      });
      setIsExistingDocument(true);
      reset({ ...savedRecord, Owner: displayOpportunityOwner(savedRecord.Owner) });
      setSearchValue(savedNumber);
      toast.success(`Opportunity ${savedNumber} ${existing ? "updated" : "added"} successfully!`);
    } catch (error) {
      toast.error(getSapErrorMessage(error) || `Opportunity ${number} could not be saved.`);
    }
  };

  const onInvalid = () => toast.error("Please enter an Opportunity Name.");

  
  const loadRecord = async (record?: OpportunityEntry) => {
    if (!record) return false;
    let loadedRecord = record;
    if (record.BPCode && !record.BPName) {
      const partner = await resolveBusinessPartnerName(record.BPCode);
      if (partner) loadedRecord = { ...record, BPName: partner.CardName };
    }
    reset({ ...loadedRecord, Owner: displayOpportunityOwner(loadedRecord.Owner) });
    setSearchValue(record.OpportunityNo);
    setIsExistingDocument(true);
    return true;
  };

  const refreshOpportunities = async () => {
    try {
      const apiOpportunities = await getSalesOpportunities();
      const mapped = apiOpportunities.map((opportunity: Record<string, unknown>, index: number) =>
        mapApiOpportunity(opportunity as Record<string, any>, index),
      );
      const mergedByNumber = new Map(
        opportunities.map((opportunity) => [opportunity.OpportunityNo, opportunity]),
      );
      mapped.forEach((opportunity) => {
        mergedByNumber.set(opportunity.OpportunityNo, opportunity);
      });
      const merged = Array.from(mergedByNumber.values());
      setOpportunities(merged);
      return merged;
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Sales opportunities could not be refreshed.");
      return null;
    }
  };

  const handleSearch = async () => {
    const no = searchValue.trim();
    if (!no) return toast.error("Please enter an Opportunity No.");
    let found = opportunities.find((opportunity) => opportunity.OpportunityNo === no);
    if (!found) {
      try {
        const response = await getSalesOpportunity(no);
        const nested =
          response && typeof response === "object" && !Array.isArray(response)
            ? (response as Record<string, unknown>).Value ??
              (response as Record<string, unknown>).value ??
              (response as Record<string, unknown>).SalesOpportunity ??
              (response as Record<string, unknown>).SalesOpportunities
            : undefined;
        const raw = Array.isArray(nested)
          ? nested[0]
          : nested && typeof nested === "object"
            ? nested
            : Array.isArray(response)
              ? response[0]
              : response;
        if (raw && typeof raw === "object" && !Array.isArray(raw)) {
          found = mapApiOpportunity(raw as Record<string, any>);
          setOpportunities((current) =>
            current.some((opportunity) => opportunity.OpportunityNo === found?.OpportunityNo)
              ? current
              : [...current, found as OpportunityEntry],
          );
        }
      } catch (error) {
        toast.error(getSapErrorMessage(error) || `Opportunity "${no}" not found.`);
        return;
      }
    }
    if (await loadRecord(found)) toast.success("Opportunity loaded successfully.");
    else toast.error(`Opportunity "${no}" not found.`);
  };

  const handleChoose = async () => {
    if (!(await loadRecord(opportunities.find((o) => o.OpportunityNo === selectedNo)))) return toast.error("Select a row first.");
    setListOpen(false);
    toast.success("Opportunity loaded successfully.");
  };

  const filteredList = opportunities.filter((o) => {
    const q = modalSearch.trim().toLowerCase();
    if (!q) return true;
    return [o.OpportunityNo, o.OpportunityName, o.BPName, o.BPCode, o.OpportunityType].some((v) =>
      v.toLowerCase().includes(q)
    );
  });

  return (
    <FormProvider {...methods}>
      <CRMDocumentLayout
        title="Opportunity"
        defaultValues={makeEmptyForm()}
        reset={reset}
        actions={
          <CRMRecordActions
            value={searchValue}
            onValueChange={setSearchValue}
            onSearch={handleSearch}
            onOpenList={async () => {
              setModalSearch("");
              setSelectedNo(null);
              setListOpen(true);
              await refreshOpportunities();
            }}
            placeholder="Search By No."
          />
        }
      >

        <BusinessPartnerLookupDialog
          open={isBusinessPartnerPickerOpen}
          onOpenChange={setIsBusinessPartnerPickerOpen}
          onSelect={handleChooseBusinessPartner}
        />

        <Dialog open={listOpen} onOpenChange={setListOpen}>
          <DialogContent className="max-w-3xl p-0">
            <DialogHeader className="border-b px-6 py-4">
              <DialogTitle className="text-lg font-semibold">Select Opportunity</DialogTitle>
            </DialogHeader>

            <div className="px-6 pt-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search Opportunity..."
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  className="h-9 pl-9"
                />
              </div>
            </div>

            <div className="max-h-[50vh] overflow-auto px-6 py-3">
              <table className="w-full min-w-[700px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#1f1f1f] text-left text-xs font-semibold uppercase tracking-wide text-white">
                    <th className="px-3 py-2">Opportunity No.</th>
                    <th className="px-3 py-2">Opportunity Name</th>
                    <th className="px-3 py-2">Business Partner</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Start Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-muted-foreground">No Opportunity record found.</td>
                    </tr>
                  ) : (
                    filteredList.map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => setSelectedNo(o.OpportunityNo)}
                        onDoubleClick={handleChoose}
                        className={cn("cursor-pointer", selectedNo === o.OpportunityNo ? "bg-muted" : "hover:bg-muted/50")}
                      >
                        <td className="border-b px-3 py-2">{o.OpportunityNo}</td>
                        <td className="border-b px-3 py-2">{o.OpportunityName}</td>
                        <td className="border-b px-3 py-2">{o.BPName}</td>
                        <td className="border-b px-3 py-2">{o.OpportunityType}</td>
                        <td className="border-b px-3 py-2">{o.Status}</td>
                        <td className="border-b px-3 py-2">{formatDisplay(o.StartDate)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setListOpen(false)}>Cancel</Button>
              <Button type="button" onClick={handleChoose} disabled={selectedNo == null}>Choose Selected</Button>
            </div>
          </DialogContent>
        </Dialog>

    
        <Dialog open={linkedDocumentOpen} onOpenChange={setLinkedDocumentOpen}>
          <DialogContent className="flex max-h-[85vh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
            <DialogHeader className="shrink-0 border-b px-6 py-4">
              <DialogTitle className="text-lg font-semibold">List of {selectedDocumentType || "Documents"}{linkDraft ? " - Drafts" : ""}</DialogTitle>
            </DialogHeader>

            <div className="flex shrink-0 items-center gap-3 border-b bg-muted/30 px-6 py-3">
              <label htmlFor="opportunity-draft-search" className="text-xs font-medium text-foreground">Find</label>
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="opportunity-draft-search" value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder={`Search ${linkDraft ? "draft " : ""}documents...`} className="h-8 pl-9" />
              </div>
              <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                {draftLoading ? "Loading..." : `${filteredDraftDocuments.length} records`}
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-6 py-3">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead className="sticky top-0 z-10 bg-[#1f1f1f] text-white">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide">
                    <th className="border-b px-3 py-2">#</th>
                    <th className="border-b px-3 py-2">#</th>
                    <th className="border-b px-3 py-2">Date</th>
                    <th className="border-b px-3 py-2">BP</th>
                    <th className="border-b px-3 py-2">Price Mode</th>
                    <th className="border-b px-3 py-2">{selectedDocumentType === "Sales Quotation" ? "Details" : "Remarks"}</th>
                    <th className="border-b px-3 py-2">Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {draftLoading ? (
                    <tr><td colSpan={7} className="h-40 text-center text-muted-foreground">Loading documents...</td></tr>
                  ) : filteredDraftDocuments.length === 0 ? (
                    <tr><td colSpan={7} className="h-40 text-center text-muted-foreground">No documents found.</td></tr>
                  ) : filteredDraftDocuments.map((record, index) => {
                    const id = getDraftEntry(record) || String(index);
                    const businessPartner = readDraftField(record, ["CardName", "BPName", "BusinessPartnerName", "CardCode", "BPCode"]);
                    const priceMode = readDraftField(record, ["PriceMode", "PriceModeDescription"]);
                    const details = readDraftField(record, ["Comments", "Remarks", "JournalMemo", "JrnlMemo", "DocumentStatus"]);
                    return (
                      <tr key={id} onClick={() => setSelectedDraftId(id)} onDoubleClick={() => chooseDraftDocument(record)} className={cn("cursor-pointer transition-colors hover:bg-muted/50", selectedDraftId === id && "bg-muted")}>
                        <td className="border-b px-3 py-2">{index + 1}</td>
                        <td className="border-b px-3 py-2">{getDraftNumber(record)}</td>
                        <td className="border-b px-3 py-2">{formatDraftDate(readDraftField(record, ["DocDate", "DocumentDate", "TaxDate"]))}</td>
                        <td className="border-b px-3 py-2">{businessPartner}</td>
                        <td className="border-b px-3 py-2">{priceMode}</td>
                        <td className="border-b px-3 py-2">{details}</td>
                        <td className="border-b px-3 py-2">{formatDraftDate(readDraftField(record, ["DocDueDate", "DueDate"]))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-4 border-t px-6 py-4">
              <span className="min-w-0 truncate text-xs text-muted-foreground">
                {selectedLinkedDocument
                  ? `Selected document: ${getDraftNumber(selectedLinkedDocument)}`
                  : "Select a row to link a document."}
              </span>
              <div className="flex shrink-0 items-center justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setLinkedDocumentOpen(false)}>Cancel</Button>
                <Button type="button" onClick={() => chooseDraftDocument()} disabled={!selectedDraftId || draftLoading}>Choose</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={payloadOpen} onOpenChange={setPayloadOpen}>
          <DialogContent className="max-w-2xl p-0">
            <DialogHeader className="border-b px-6 py-4">
              <DialogTitle className="text-lg font-semibold">Opportunity Payload</DialogTitle>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-auto px-6 py-4">
              <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{payloadText}</pre>
            </div>
            <div className="flex justify-end gap-2 border-t px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(payloadText);
                  toast.success("Payload copied to clipboard.");
                }}
              >
                Copy
              </Button>
              <Button type="button" onClick={() => setPayloadOpen(false)}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>

        
        <form onSubmit={handleSubmit(onValid, onInvalid)}>
          {/* Header */}
          <div className="grid grid-cols-2 gap-x-10 bg-white px-6 py-6">
            <div className="space-y-3">
              <FieldRow label="Opportunity Type">
                <div className="flex items-center gap-5">
                  {["Sales", "Purchasing"].map((type) => (
                    <label key={type} className="flex cursor-pointer items-center gap-1.5 text-sm">
                      <input type="radio" value={type} className="h-3.5 w-3.5 accent-foreground" {...register("OpportunityType")} />
                      {type}
                    </label>
                  ))}
                </div>
              </FieldRow>
              <FieldRow label="Business Partner Code">
                <div className="flex items-center gap-1">
                  <Input
                    {...register("BPCode", { onBlur: (event) => { void resolveBusinessPartnerName(event.target.value); } })}
                    disabled={getFieldSettings(97, "headerFieds", "BPCode").enable === false}
                    className="h-7 w-48"
                  />
                  <Button type="button" variant="outline" size="icon" className="h-7 w-7" onClick={() => setIsBusinessPartnerPickerOpen(true)} aria-label="Select Business Partner">
                    <Search className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </FieldRow>
              <TextField label="Business Partner Name" name="BPName"   width="w-48"/>
              <SelectField label="Contact Person" name="ContactPerson" options={contactPersonOptions}   width="w-48" />
              <TextField label="Total Amount Invoiced" name="TotalAmountInvoiced" readOnly   width="w-48" />
              <TextField label="Business Partner Territory" name="BPTerritory"   width="w-48" />
              <SelectField label="Sales Employee" name="SalesEmployee" options={salesPersonOptions}   width="w-48"/>
              <TextField label="Owner" name="Owner"   width="w-48" />

              <div className="grid items-center" style={{ gridTemplateColumns: "160px 1fr" }}>
                <span />
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" className="h-4 w-4" {...register("DisplayInSystemCurrency")} />
                  Display in System Currency
                </label>
              </div>
            </div>

            <div className="space-y-3 justify-self-end">
              <TextField label="Opportunity Name" name="OpportunityName" labelWidth="120px" options={{ required: true }}   width="w-48"/>
              <TextField label="Opportunity No." name="OpportunityNo" labelWidth="120px" readOnly   width="w-48" />
              <SelectField label="Status" name="Status" options={STATUSES} labelWidth="120px"   width="w-48" />
              <DateField label="Start Date" name="StartDate" labelWidth="120px"   width="w-48"/>
              <DateField label="Closing Date" name="ClosingDate" labelWidth="120px"   width="w-48"/>
              <TextField label="Open Activities" name="OpenActivities" labelWidth="120px" readOnly   width="w-48"/>
              <TextField label="Closing %" name="ClosingPercent" labelWidth="120px" readOnly right   width="w-48" />
            </div>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="potential" className="mt-2 bg-white px-6 pb-6">
            <TabsList className="h-11 w-fit rounded-xl bg-[#1f1f1f] p-1">
              {TABS.map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* Potential */}
            <TabsContent value="potential">
              <div className="grid grid-cols-[420px_1fr] gap-4 pt-4">
                <div className="space-y-3">
                  <FieldRow label="Predicted Closing In" labelWidth="180px">
                    <div className="flex items-center gap-2">
                      <Input {...register("PredictedClosingIn")} className="h-7 w-20" />
                      <Controller
                        control={methods.control}
                        name="PredictedClosingUnit"
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger className="h-7 w-24"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {UNITS.map((u) => (
                                <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                  </FieldRow>
                  <DateField label="Predicted Closing Date" name="PredictedClosingDate" labelWidth="180px" width="w-45" />
                  <TextField label="Potential Amount" name="PotentialAmount" labelWidth="180px" width="w-45" right />
                  <TextField label="Weighted Amount" name="WeightedAmount" labelWidth="180px" width="w-45" right readOnly />
                  <TextField label="Gross Profit %" name="GrossProfitPercent" labelWidth="180px" width="w-45" right readOnly />
                  <TextField label="Gross Profit Total" name="GrossProfitTotal" labelWidth="180px" width="w-45" right readOnly />
                  <SelectField label="Level of Interest" name="LevelOfInterest" options={LEVELS} labelWidth="180px" width="w-45" />
                </div>

                <FieldArrayTable
                  name="InterestRange"
                  title="Interest Range"
                  columns={INTEREST_COLUMNS}
                  emptyRow={EMPTY.interest}
                  exclusiveCheck="Primary"
                />
              </div>
            </TabsContent>

            {/* General */}
            <TabsContent value="general">
              <div className="pt-4">
                <div className="grid grid-cols-2 gap-x-10">
                  <div className="space-y-2">
                    <TextField label="BP Channel Code" name="BPChannelCode" labelWidth="180px"   width="w-48" />
                    <Controller
                      control={methods.control}
                      name="BPChannelName"
                      render={({ field }) => (
                        <FieldRow label="BP Channel Name" labelWidth="180px">
                          <Select
                            value={field.value || undefined}
                            onValueChange={(value) => {
                              const selected = bpChannelNameOptions.find((option) => option.value === value);
                              field.onChange(value);
                              if (selected) setValue("BPChannelCode", selected.code);
                            }}
                            disabled={getFieldSettings(97, "headerFieds", "BPChannelName").enable === false}
                          >
                            <SelectTrigger className="h-7 w-48"><SelectValue placeholder="Select BP channel" /></SelectTrigger>
                            <SelectContent>
                              {bpChannelNameOptions.map((option) => <SelectItem key={`${option.code}-${option.value}`} value={option.value}>{option.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </FieldRow>
                      )}
                    />
                    <SelectField label="BP Channel Contact" name="BPChannelContact" options={contactOptions} labelWidth="180px"   width="w-48"/>
                  </div>
                  <div className="space-y-2 justify-self-end">
                    <TextField label="Business Partner Project" name="BusinessPartnerProject" labelWidth="180px"   width="w-48" />
                    <SelectField label="Information Source" name="InformationSource" options={SOURCES} labelWidth="180px"   width="w-48" />
                    <SelectField label="Industry" name="Industry" options={industryOptions} labelWidth="180px"   width="w-48" />
                  </div>
                </div>

                <div className="mt-3 grid items-start gap-2" style={{ gridTemplateColumns: "180px 1fr" }}>
                  <label className="pt-1 text-sm">Remarks</label>
                  <textarea
                    {...register("Remarks")}
                    className="min-h-[325px] w-full resize-none rounded-sm border border-input bg-background px-2 py-1.5 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
            </TabsContent>

            {/* Stages */}
            <TabsContent value="stages">
              <div className="overflow-x-auto pt-2">
                <FieldArrayTable name="StageRange" title="Stages" columns={STAGE_COLUMNS.map((column) => column.name === "SalesEmployee" ? { ...column, options: salesPersonOptions } : column)} emptyRow={EMPTY.stage} minWidth={1300} />
              </div>
            </TabsContent>

            {/* Partners */}
            <TabsContent value="partners">
              <div className="pt-2">
                <FieldArrayTable name="PartnerRange" title="Partners" columns={PARTNER_COLUMNS} emptyRow={EMPTY.partner} />
              </div>
            </TabsContent>

            {/* Competitors */}
            <TabsContent value="competitors">
              <div className="pt-2">
                <FieldArrayTable name="CompetitorRange" title="Competitors" columns={COMPETITOR_COLUMNS} emptyRow={EMPTY.competitor} />
              </div>
            </TabsContent>

            {/* Summary */}
            <TabsContent value="summary">
              <div className="grid grid-cols-[430px_1fr] gap-6 pt-2">
                <div className="space-y-3">
                  <FieldRow label="Opportunity Status" labelWidth="180px">
                    <div className="flex items-center gap-10">
                      {STATUSES.map((s) => (
                        <label key={s.value} className="flex cursor-pointer items-center gap-2 text-sm">
                          <input type="radio" value={s.value} className="h-3.5 w-3.5 accent-foreground" {...register("Status")} />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  </FieldRow>
                  <div className="flex items-center gap-2">
                    <Checkbox checked={linkDraft} onCheckedChange={(checked) => {
                      setLinkDraft(checked === true);
                      setValue("LinkedDocumentNumber", "");
                      setSelectedDraftId(null);
                    }} className="border-gray-500" />
                    <label className="text-sm">Link Draft</label>
                  </div>

                  <FieldRow label="Document Type" labelWidth="160px" >
                    <Controller
                      control={methods.control}
                      name="LinkedDocumentType"
                      render={({ field }) => (
                        <Select value={field.value || undefined} onValueChange={(value) => {
                          field.onChange(value);
                          setValue("LinkedDocumentNumber", "");
                          setSelectedDraftId(null);
                        }}>
                          <SelectTrigger className="h-7 w-48"><SelectValue placeholder="Select" /></SelectTrigger>
                          <SelectContent>
                            {LINKED_DOCUMENT_GROUPS.map((group, groupIndex) => (
                              <React.Fragment key={groupIndex}>
                                {groupIndex > 0 && <SelectSeparator />}
                                {group.map((documentType) => (
                                  <SelectItem key={documentType} value={documentType}>{documentType}</SelectItem>
                                ))}
                              </React.Fragment>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </FieldRow>

                  <FieldRow label="Document No." labelWidth="160px">
                    <div className="flex w-48">
                      <Input {...register("LinkedDocumentNumber")} readOnly className="h-7 rounded-r-none bg-muted" />
                      <Button type="button" variant="outline" aria-label="Select Draft Document" onClick={openDraftDocumentSelection} className="h-7 w-8 shrink-0 rounded-l-none px-1">
                        <Search className="h-4 w-4" />
                      </Button>
                    </div>
                  </FieldRow>

                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={showDocumentsRelatedToBP} onCheckedChange={(checked) => setShowDocumentsRelatedToBP(checked === true)} className="border-2 border-gray-400" />
                    Show Documents Related to the BP
                  </label>
                </div>

                <div>
                  <FieldArrayTable name="ReasonRange" title="Reasons" columns={REASON_COLUMNS} emptyRow={EMPTY.reason} />
                </div>
              </div>
            </TabsContent>

            {/* Attachments */}
            <TabsContent value="attachments">
              <AttachmentsTab />
            </TabsContent>
          </Tabs>

          {/* Footer buttons */}
          <div className="mt-4 flex items-center justify-between border-t bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <Button type="submit" className="h-9 min-w-[70px] px-5 font-medium">
                {isExistingDocument ? "Update" : "Add"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9 min-w-[70px] px-5 font-medium"
                onClick={() => {
                  reset(makeEmptyForm());
                  if (currentUserName) setValue("Owner", currentUserName);
                  setSearchValue("");
                  setIsExistingDocument(false);
                }}
              >
                Cancel
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" className="h-9 px-5 font-medium">Related Activities</Button>
              <Button type="button" variant="outline" className="h-9 px-5 font-medium">Related Documents</Button>
            </div>
          </div>
        </form>
      </CRMDocumentLayout>
    </FormProvider>
  );
}
