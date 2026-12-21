"use client";

import React, { useEffect, useRef, useState } from "react";
import { useForm, useFieldArray, Controller, type Control } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectSeparator,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { CalendarIcon, Plus, Trash2, Search, FolderOpen, Eye, FolderClosed } from "lucide-react";
import { toast } from "sonner";
import { CRMDocumentLayout } from "@/components/CRM/CRMDocumentLayout";
import { CRMFooter } from "@/components/CRM/CRMFooter";
import { CRMRecordActions } from "@/components/CRM/CRMRecordActions";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { getCampaign, getCampaigns, patchCampaign, postCampaign } from "@/api+/sap/crm/crmService";
import { getCampaignResponseTypes } from "@/api+/sap/crm/crmService";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { useAuth } from "@/context/authContext";
import { getBusinessPartnerByCode, getBpChannelContactOptions, getBusinessPartnerGroups } from "@/api+/sap/BusinessPartner/BPService";
import { BusinessPartnerLookupDialog } from "@/components/CRM/BusinessPartnerLookupDialog";


type TargetBP = {
  Internal: boolean;
  BPCode: string;
  BPName: string;
  CreateActivity: boolean;
  AssignTo: string;
  Name: string;
  BPGroup: string;
  Industry: string;
  Status: string;
  Contact: string;
  FirstName: string;
  MiddleName: string;
  LastName: string;
  Title: string;
  Position: string;
  Email: string;
  Telephone: string;
  MobilePhone: string;
  Fax: string;
  Address: string;
  AddressID: string;
  Response: boolean;
  ResponseType: string;
  FederalTaxID:string,
  StreetNo:string,
  DocumentType:string,
  ShowBPDocuments:boolean,
  DocumentNumber:string,
};

type ItemRow = {
  ItemNo: string;
  ItemDescription: string;
  ItemType: string;
  ItemGroup: string;
};

type PartnerRow = {
  Name: string;
  Relationship: string;
  RelatedBP: string;
  Remarks: string;
};

type Attachment = {
  id: number;
  TargetPath: string;
  FileName: string;
  AttachmentDate: string;
  FreeText: string;
  CopyToTarget: boolean;
  file?: File;
};

type CampaignRecord = {
  TargetGroupType: "Customer" | "Vendor";
  CampaignNo: string;
  CampaignType: string;
  Owner: string;
  StartDate: string;
  Remarks: string;
  CreatedByWizard: boolean;

  CampaignName: string;
  TargetGroup: string;
  Status: string;
  EndDate: string;

  TargetBPs: TargetBP[];
  Items: ItemRow[];
  Partners: PartnerRow[];
};

type StoredCampaignRecord = CampaignRecord & { id: string };

const LOCAL_CAMPAIGN_STORAGE_KEY = "crm.campaign.local-records.v1";

function readLocalCampaigns(): StoredCampaignRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_CAMPAIGN_STORAGE_KEY) || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is StoredCampaignRecord =>
          item && typeof item === "object" && typeof item.CampaignNo === "string" && !!item.CampaignNo,
        )
      : [];
  } catch {
    return [];
  }
}

function storeLocalCampaign(record: StoredCampaignRecord) {
  if (typeof window === "undefined") return;
  try {
    const byNumber = new Map(readLocalCampaigns().map((item) => [item.CampaignNo, item]));
    byNumber.set(record.CampaignNo, record);
    window.localStorage.setItem(LOCAL_CAMPAIGN_STORAGE_KEY, JSON.stringify(Array.from(byNumber.values())));
  } catch {
    // Keep the API operation successful if browser storage is unavailable.
  }
}

const CAMPAIGN_DOCUMENT_GROUPS = [
  ["Sales Quotation", "Sales Order", "Deliveries", "Return Request", "Returns", "A/R Invoices", "A/R Credit Memos", "A/R Down Payment"],
  ["Purchase Request", "Purchase Quotation", "Purchase Orders", "Goods Receipt PO", "Goods Return Request", "Goods Return", "A/P Invoices", "A/P Credit Memos", "Landed Costs", "A/P Down Payment"],
  ["Incoming Payments", "Outgoing Payments", "Deposits", "Checks for Payment", "Journal Entries"],
];


const EMPTY_TARGET_BP: TargetBP = {
  Internal: false,
  BPCode: "",
  BPName: "",
  CreateActivity: false,
  AssignTo: "User",
  Name: "",
  BPGroup: "",
  Industry: "",
  Status: "",
  Contact: "",
  FirstName: "",
  MiddleName: "",
  LastName: "",
  Title: "",
  Position: "",
  Email: "",
  Telephone: "",
  MobilePhone: "",
  Fax: "",
  Address: "",
  AddressID: "",
  Response: false,
  ResponseType: "",
  FederalTaxID:"",
  StreetNo:"",
  DocumentType:"",
  ShowBPDocuments:false,
  DocumentNumber:"",
};

const EMPTY_ITEM: ItemRow = { ItemNo: "", ItemDescription: "", ItemType: "", ItemGroup: "" };
const EMPTY_PARTNER: PartnerRow = { Name: "", Relationship: "", RelatedBP: "", Remarks: "" };
const GRID_MIN_ROWS = 5;

function makeEmptyForm(): CampaignRecord {
  return {
    TargetGroupType: "Customer",
    CampaignNo: "",
    CampaignType: "",
    Owner: "",
    StartDate: "",
    Remarks: "",
    CreatedByWizard: false,

    CampaignName: "",
    TargetGroup: "",
    Status: "Open",
    EndDate: "",

    TargetBPs: [{ ...EMPTY_TARGET_BP,  }],
    Items: Array.from({ length: GRID_MIN_ROWS }, () => ({ ...EMPTY_ITEM })),
    Partners: Array.from({ length: GRID_MIN_ROWS }, () => ({ ...EMPTY_PARTNER })),
  };
}



type RawTargetBP = {
  BPCode?: string | null;
  BPName?: string | null;
  BPGroupName?: string | null;
  BPIndustryName?: string | null;
  BPStatus?: string | null;
  ContactCode?: string | null;
  ContactTitle?: string | null;
  ContactPosition?: string | null;
  ContactEmail?: string | null;
  ContactTelephone?: string | null;
  ContactMobile?: string | null;
  ContactFax?: string | null;
  ContactAddress?: string | null;
  Response?: string | null;
  FirstName?: string | null;
  MiddleName?: string | null;
  LastName?: string | null;
  AddressID?: string | null;
  FederalTaxID?: string | null;
  StreetNo?: string | null;
  CreateActivity?: string | null;
  AssignTo?: string | null;
  AssignName?: number | string | null;
  ResponseType?: string | null;
  DocType?: string | null;
  IsShowLinkedDoc?: string | null;
  DocNumber?: string | number | null;
};

type RawCampaignItem = {
  ItemCode?: string | null;
  ItemName?: string | null;
  ItemType?: string | null;
  ItemGroup?: string | null;
};

type RawCampaignPartner = {
  Name?: string | null;
  Relationship?: string | null;
  RelatedBP?: string | null;
  Remarks?: string | null;
};

type RawCampaign = {
  CampaignNumber: number | string;
  CampaignName: string;
  CampaignType?: string | null;
  TargetGroup?: string | null;
  Owner?: string | null;
  Status?: string | null;
  StartDate?: string | null;
  FinishDate?: string | null;
  Remarks?: string | null;
  GeneratedByWizard?: string | null;
  TargetGroupType?: string | null;
  CampaignBusinessPartners?: RawTargetBP[];
  CampaignItems?: RawCampaignItem[];
  CampaignPartners?: RawCampaignPartner[];
};

const CAMPAIGN_TYPE_MAP: Record<string, string> = {
  ctEmail: "E-Mail",
  ctMail: "Mail",
  ctFax: "Fax",
  ctPhoneCall: "Phone Call",
  ctMeeting: "Meeting",
  ctSMS: "SMS",
  ctWeb: "Web",
  ctOthers: "Others",
  // Legacy values are normalized to the valid SAP campaign types.
  ctDirectMail: "Mail",
  ctAdvertisement: "Others",
  ctEvent: "Others",
};

const CAMPAIGN_TYPE_REVERSE_MAP: Record<string, string> = {
  "E-Mail": "ctEmail",
  Mail: "ctMail",
  Fax: "ctFax",
  "Phone Call": "ctPhoneCall",
  Meeting: "ctMeeting",
  SMS: "ctSMS",
  Web: "ctWeb",
  Others: "ctOthers",
  "Direct Mail": "ctMail",
  Advertisement: "ctOthers",
  Event: "ctOthers",
};

const STATUS_MAP: Record<string, string> = {
  csOpen: "Open",
  csInProgress: "In Progress",
  csClosed: "Closed",
  csCancelled: "Cancelled",
};

const STATUS_REVERSE_MAP: Record<string, string> = {
  "Open": "csOpen",
  "In Progress": "csInProgress",
  "Closed": "csClosed",
  "Cancelled": "csCancelled",
};

const TARGET_GROUP_TYPE_MAP: Record<string, "Customer" | "Vendor"> = {
  tgtCustomer: "Customer",
  tgtVendor: "Vendor",
};

const ASSIGN_TO_MAP: Record<string, string> = {
  catUser: "User",
  catTeam: "Team",
};

const ASSIGN_TO_REVERSE_MAP: Record<string, string> = {
  "User": "catUser",
  "Team": "catTeam",
};

const DOC_TYPE_MAP: Record<string, string> = {
  ldtQuotation: "Sales Quotation",
  ldtOrder: "Sales Order",
  ldtInvoice: "A/R Invoices",
  ldtDelivery: "Deliveries",
  ldtEmptyLink: "",
};

const DOC_TYPE_REVERSE_MAP: Record<string, string> = {
  "Sales Quotation": "ldtQuotation",
  "Sales Order": "ldtOrder",
  "A/R Invoices": "ldtInvoice",
  Deliveries: "ldtDelivery",
  "Quotation": "ldtQuotation",
  "Order": "ldtOrder",
  "Invoice": "ldtInvoice",
  "Delivery": "ldtDelivery",
};

const isYes = (v?: string | null) => v === "tYES";

const isoDateOnly = (value?: string | null): string => {
  if (!value) return "";
  return value.split("T")[0] ?? "";
};

function padRows<T>(rows: T[], empty: T, minRows: number): T[] {
  if (rows.length >= minRows) return rows;
  return [...rows, ...Array.from({ length: minRows - rows.length }, () => ({ ...empty }))];
}

function mapRawCampaignToRecord(raw: RawCampaign): CampaignRecord & { id: string } {
  const targetBPs: TargetBP[] = (raw.CampaignBusinessPartners ?? []).map((bp) => ({
    Internal: false, 
    BPCode: bp.BPCode ?? "",
    BPName: bp.BPName ?? "",
    CreateActivity: isYes(bp.CreateActivity),
    AssignTo: bp.AssignTo ? ASSIGN_TO_MAP[bp.AssignTo] ?? "User" : "User",
    Name: bp.AssignName != null ? String(bp.AssignName) : "",
    BPGroup: bp.BPGroupName ?? "",
    Industry: bp.BPIndustryName ?? "",
    Status: bp.BPStatus ?? "",
    Contact: bp.ContactCode ?? "",
    FirstName: bp.FirstName ?? "",
    MiddleName: bp.MiddleName ?? "",
    LastName: bp.LastName ?? "",
    Title: bp.ContactTitle ?? "",
    Position: bp.ContactPosition ?? "",
    Email: bp.ContactEmail ?? "",
    Telephone: bp.ContactTelephone ?? "",
    MobilePhone: bp.ContactMobile ?? "",
    Fax: bp.ContactFax ?? "",
    Address: bp.ContactAddress ?? "",
    AddressID: bp.AddressID ?? "",
    Response: isYes(bp.Response),
    ResponseType: bp.ResponseType ?? "",
    FederalTaxID: bp.FederalTaxID ?? "",
    StreetNo: bp.StreetNo ?? "",
    DocumentType: bp.DocType ? DOC_TYPE_MAP[bp.DocType] ?? "" : "",
    ShowBPDocuments: isYes(bp.IsShowLinkedDoc),
    DocumentNumber: bp.DocNumber != null ? String(bp.DocNumber) : "",
  }));

  const items: ItemRow[] = (raw.CampaignItems ?? []).map((it) => ({
    ItemNo: it.ItemCode ?? "",
    ItemDescription: it.ItemName ?? "",
    ItemType: it.ItemType ?? "",
    ItemGroup: it.ItemGroup ?? "",
  }));

  const partners: PartnerRow[] = (raw.CampaignPartners ?? []).map((p) => ({
    Name: p.Name ?? "",
    Relationship: p.Relationship ?? "",
    RelatedBP: p.RelatedBP ?? "",
    Remarks: p.Remarks ?? "",
  }));

  return {
    id: `c-${raw.CampaignNumber}`,
    TargetGroupType: raw.TargetGroupType
      ? TARGET_GROUP_TYPE_MAP[raw.TargetGroupType] ?? "Customer"
      : "Customer",
    CampaignNo: String(raw.CampaignNumber ?? ""),
    CampaignType: raw.CampaignType ? CAMPAIGN_TYPE_MAP[raw.CampaignType] ?? "" : "",
    Owner: raw.Owner ?? "",
    StartDate: isoDateOnly(raw.StartDate),
    Remarks: raw.Remarks ?? "",
    CreatedByWizard: isYes(raw.GeneratedByWizard),

    CampaignName: raw.CampaignName ?? "",
    TargetGroup: raw.TargetGroup ?? "",
    Status: raw.Status ? STATUS_MAP[raw.Status] ?? "Open" : "Open",
    EndDate: isoDateOnly(raw.FinishDate),

    TargetBPs: targetBPs.length ? targetBPs : [{ ...EMPTY_TARGET_BP }],
    Items: padRows(items, EMPTY_ITEM, GRID_MIN_ROWS),
    Partners: padRows(partners, EMPTY_PARTNER, GRID_MIN_ROWS),
  };
}


const SEED_CAMPAIGNS: any[] = [
{
	CampaignNumber : 1,
	CampaignName : "Test",
	CampaignType : "ctEmail",
	TargetGroup : null,
	Owner : null,
	Status : "csOpen",
	StartDate : "2021-05-03T00:00:00Z",
	FinishDate : null,
	Remarks : null,
	GeneratedByWizard : "tNO",
	AttachementsEntry : null,
	TargetGroupType : "tgtCustomer",
	CampaignBusinessPartners :
	[
		{
			CampaignNumber : 1,
			CampaignLineNumber : 1,
			BPCode : "C20000",
			BPName : "Maxi Teq",
			BPGroupName : "Construction",
			BPIndustryName : "",
			BPStatus : "A",
			ContactCode : "Maxi Teq",
			ContactTitle : "Mr.",
			ContactPosition : "CEO",
			ContactEmail : "max.teq@maxi-teq.sap.com",
			ContactTelephone : "02 5894 9410",
			ContactMobile : "0417 575077",
			ContactFax : "02 5894 9487",
			ContactAddress : "\"300 Billings Street, Sydney\"",
			Response : "tNO",
			RelatedSalesOpportunity : null,
			Street : "300 Billings Street",
			Block : "Suite 500",
			City : "Sydney",
			ZipCode : "2001",
			County : null,
			State : "NSW",
			Country : "AU",
			Building : "",
			DocType : "ldtEmptyLink",
			IsShowLinkedDoc : "tNO",
			DocNumber : null,
			DocEntry : null,
			FirstName : null,
			MiddleName : null,
			LastName : null,
			AddressID : "Bill To",
			AddressType : null,
			AddressName2 : null,
			AddressName3 : null,
			FederalTaxID : "79 933 596 217",
			StreetNo : null,
			CreateActivity : "tYES",
			AssignTo : "catUser",
			AssignName : 1000001,
			ResponseType : null
		}
	],
	CampaignItems : [],
	CampaignPartners : []
},
{
	CampaignNumber : 2,
	CampaignName : "Test",
	CampaignType : "ctEmail",
	TargetGroup : null,
	Owner : null,
	Status : "csOpen",
	StartDate : "2021-05-03T00:00:00Z",
	FinishDate : null,
	Remarks : "ACD",
	GeneratedByWizard : "tYES",
	AttachementsEntry : null,
	TargetGroupType : "tgtCustomer",
	CampaignBusinessPartners : 
	[
		{
			CampaignNumber : 2,
			CampaignLineNumber : 1,
			BPCode : "C20000",
			BPName : "Maxi Teq",
			BPGroupName : "Construction",
			BPIndustryName : null,
			BPStatus : "A",
			ContactCode : "Maxi Teq",
			ContactTitle : "Mr.",
			ContactPosition : "CEO",
		    ContactEmail     : "max.teq@maxi-teq.sap.com",
		    ContactTelephone : "02 5894 9410",
		    ContactMobile    : "0417 575077",
		    ContactFax  : "02 5894 9487",
			ContactAddress : "\"300 Billings Street, Sydney\"",
			Response : "tNO",
			RelatedSalesOpportunity : null,
			Street : "300 Billings Street",
			Block : "Suite 500",
			City : "Sydney",
			ZipCode : "2001",
			County : null,
			State : "NSW",
			Country : "AU",
			Building : "",
			DocType : "ldtEmptyLink",
			IsShowLinkedDoc : "tNO",
			DocNumber : null,
			DocEntry : null,
			FirstName : null,
			"MiddleName" : null,
			"LastName" : null,
			"AddressID" : "Bill To",
			"AddressType" : null,
			"AddressName2" : null,
			"AddressName3" : null,
			"FederalTaxID" : "79 933 596 217",
			"StreetNo" : null,
			"CreateActivity" : "tYES",
			"AssignTo" : "catUser",
			"AssignName" : 1000001,
			"ResponseType" : null
		}
	],
	"CampaignItems" : 
	[
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 0,
			"ItemCode" : "10001",
			"ItemName" : "Master Batch Orange",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 1,
			"ItemCode" : "10002",
			"ItemName" : "Master Batch Red",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 2,
			"ItemCode" : "10003",
			"ItemName" : "Master Batch Green",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 3,
			"ItemCode" : "10004",
			"ItemName" : "Resin",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 4,
			"ItemCode" : "10005",
			"ItemName" : "White Ink",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 5,
			"ItemCode" : "10006",
			"ItemName" : "Blue Ink",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 6,
			"ItemCode" : "10007",
			"ItemName" : "Yeloow Ink",
			"ItemType" : "citItems",
			"ItemGroup" : "Raw Material"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 7,
			"ItemCode" : "A00001",
			"ItemName" : "J.B. Officeprint 1420",
			"ItemType" : "citItems",
			"ItemGroup" : "J.B. Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 8,
			"ItemCode" : "A00002",
			"ItemName" : "J.B. Officeprint 1111",
			"ItemType" : "citItems",
			"ItemGroup" : "J.B. Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 9,
			"ItemCode" : "A00003",
			"ItemName" : "J.B. Officeprint 1186",
			"ItemType" : "citItems",
			"ItemGroup" : "J.B. Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 10,
			"ItemCode" : "A00004",
			"ItemName" : "Rainbow Color Printer 5.0",
			"ItemType" : "citItems",
			"ItemGroup" : "Rainbow Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 11,
			"ItemCode" : "A00005",
			"ItemName" : "Rainbow Color Printer 7.5",
			"ItemType" : "citItems",
			"ItemGroup" : "Rainbow Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 12,
			"ItemCode" : "A00006",
			"ItemName" : "Rainbow 1200 Laser Series",
			"ItemType" : "citItems",
			"ItemGroup" : "Rainbow Printers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 13,
			"ItemCode" : "B10000",
			"ItemName" : "Printer Label",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 14,
			"ItemCode" : "C00001",
			"ItemName" : "Motherboard BTX",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 15,
			"ItemCode" : "C00002",
			"ItemName" : "Motherboard MicroATX",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 16,
			"ItemCode" : "C00003",
			"ItemName" : "Quadcore CPU 3.4 GHz",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 17,
			"ItemCode" : "C00004",
			"ItemName" : "Tower Case with Power supply",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 18,
			"ItemCode" : "C00005",
			"ItemName" : "WLAN Card",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 19,
			"ItemCode" : "C00006",
			"ItemName" : "Gigabit Network Card",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 20,
			"ItemCode" : "C00007",
			"ItemName" : "Hard Disk 3TB",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 21,
			"ItemCode" : "C00008",
			"ItemName" : "Computer Monitor 24\" HDMI",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 22,
			"ItemCode" : "C00009",
			"ItemName" : "Keyboard Comfort USB",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 23,
			"ItemCode" : "C00010",
			"ItemName" : "Mouse USB",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 24,
			"ItemCode" : "C00011",
			"ItemName" : "Memory DDR RAM 8GB",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 25,
			"ItemCode" : "C00012",
			"ItemName" : "Cabinet for external HD",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 26,
			"ItemCode" : "C00013",
			"ItemName" : "1 TB disk for external HD",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 27,
			"ItemCode" : "C00014",
			"ItemName" : "Laptop case",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 28,
			"ItemCode" : "D00001",
			"ItemName" : "Portable Hard Disk 1TB",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 29,
			"ItemCode" : "D00002",
			"ItemName" : "Portable Hard Disk 2TB",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 30,
			"ItemCode" : "E00001",
			"ItemName" : "Secondhand Tablets",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 31,
			"ItemCode" : "FG-10001",
			"ItemName" : "Final Product 1",
			"ItemType" : "citItems",
			"ItemGroup" : "Finished Goods"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 32,
			"ItemCode" : "FG-10002",
			"ItemName" : "Final Product 2",
			"ItemType" : "citItems",
			"ItemGroup" : "Finished Goods"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 33,
			"ItemCode" : "FG-10003",
			"ItemName" : "Final Product 3",
			"ItemType" : "citItems",
			"ItemGroup" : "Finished Goods"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 34,
			"ItemCode" : "I00001",
			"ItemName" : "Blu-Ray Disc 10-Pack",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 35,
			"ItemCode" : "I00002",
			"ItemName" : "Blu-Ray DL Disc 10-Pack",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 36,
			"ItemCode" : "I00003",
			"ItemName" : "USB Flashdrive 128GB",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 37,
			"ItemCode" : "I00004",
			"ItemName" : "USB Flashdrive 256GB",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 38,
			"ItemCode" : "I00005",
			"ItemName" : "J.B. Laptop Batteries X1 series",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 39,
			"ItemCode" : "I00006",
			"ItemName" : "J.B. Laptop Batteries X2 series",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 40,
			"ItemCode" : "I00007",
			"ItemName" : "Rainbow Printer 9.5 Inkjet Cartridge",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 41,
			"ItemCode" : "I00008",
			"ItemName" : "Rainbow Nuance Ink 6-Pack and Photo Paper Kit",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 42,
			"ItemCode" : "I00009",
			"ItemName" : "SLR PreciseShot PX1500",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 43,
			"ItemCode" : "I00010",
			"ItemName" : "SLR M-CAM 40C",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 44,
			"ItemCode" : "I00011",
			"ItemName" : "KG USB Travel Hub",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 45,
			"ItemCode" : "I00012",
			"ItemName" : "KG PC-to-Mac Transfer Kit",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 46,
			"ItemCode" : "I00013",
			"ItemName" : "SDHC 64 GB CLASS 10 Memory Card",
			"ItemType" : "citItems",
			"ItemGroup" : "Storage"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 47,
			"ItemCode" : "L10001",
			"ItemName" : "Labor Hours Production",
			"ItemType" : "citLabel",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 48,
			"ItemCode" : "LB0001",
			"ItemName" : "Daily Service Labor Charge",
			"ItemType" : "citLabel",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 49,
			"ItemCode" : "LB0002",
			"ItemName" : "Hourly Service Labor Charge",
			"ItemType" : "citLabel",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 50,
			"ItemCode" : "LM4029",
			"ItemName" : "LeMon 4029 Printer",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 51,
			"ItemCode" : "LM4029ACA",
			"ItemName" : "LeMon 4029 Printer AC Adapter",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 52,
			"ItemCode" : "LM4029APCD",
			"ItemName" : "LeMon 4029 Printer AC Power Cord",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 53,
			"ItemCode" : "LM4029D",
			"ItemName" : "LeMon 4029 500 sheet paper drawer",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 54,
			"ItemCode" : "LM4029MC",
			"ItemName" : "Memory Chip",
			"ItemType" : "citItems",
			"ItemGroup" : "Accessories"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 55,
			"ItemCode" : "LM4029PH",
			"ItemName" : "LeMon 4029 Printer Head",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 56,
			"ItemCode" : "LM4029PS",
			"ItemName" : "LeMon 4029 Printer Power Supply",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 57,
			"ItemCode" : "LM4029SB",
			"ItemName" : "LeMon 4029 Printer System Board",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 58,
			"ItemCode" : "MRP_BOM",
			"ItemName" : "MRP_BOM",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 59,
			"ItemCode" : "MRP_Child1",
			"ItemName" : "MRP_Child1",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 60,
			"ItemCode" : "MRP_Child2",
			"ItemName" : "MRP_Child2",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 61,
			"ItemCode" : "MRP_Grandchild",
			"ItemName" : "MRP_Grandchild",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 62,
			"ItemCode" : "MRP_Item1",
			"ItemName" : "MRP_Item1",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 63,
			"ItemCode" : "MRP_Item2",
			"ItemName" : "MRP_Item2",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 64,
			"ItemCode" : "MRP_Item3",
			"ItemName" : "MRP_Item3",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 65,
			"ItemCode" : "MRP_Item4",
			"ItemName" : "MRP_Item4",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 66,
			"ItemCode" : "MRP_Item5",
			"ItemName" : "MRP_Item5",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 67,
			"ItemCode" : "P10001",
			"ItemName" : "PC - 8x core, DDR 32GB, 2TB HDD",
			"ItemType" : "citItems",
			"ItemGroup" : "PCs"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 68,
			"ItemCode" : "P10002",
			"ItemName" : "PC - 12x core, 64GB, 5 x 150GB SSD",
			"ItemType" : "citItems",
			"ItemGroup" : "PCs"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 69,
			"ItemCode" : "P10003",
			"ItemName" : "PC Set 1",
			"ItemType" : "citItems",
			"ItemGroup" : "PCs"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 70,
			"ItemCode" : "P10004",
			"ItemName" : "PC Set 2",
			"ItemType" : "citItems",
			"ItemGroup" : "PCs"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 71,
			"ItemCode" : "P20001",
			"ItemName" : "4GB Memory Server",
			"ItemType" : "citItems",
			"ItemGroup" : "Servers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 72,
			"ItemCode" : "P20002",
			"ItemName" : "32GB Memory Server",
			"ItemType" : "citItems",
			"ItemGroup" : "Servers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 73,
			"ItemCode" : "P20003",
			"ItemName" : "External HD",
			"ItemType" : "citItems",
			"ItemGroup" : "Storage"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 74,
			"ItemCode" : "R00001",
			"ItemName" : "Printer Papaer A4 White",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 75,
			"ItemCode" : "R00002",
			"ItemName" : "Printer Paper A4 Recycled",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 76,
			"ItemCode" : "S10000",
			"ItemName" : "Server Point 10000",
			"ItemType" : "citItems",
			"ItemGroup" : "Servers"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 77,
			"ItemCode" : "SF-10001",
			"ItemName" : "COKE",
			"ItemType" : "citItems",
			"ItemGroup" : "Plastic Semi Product"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 78,
			"ItemCode" : "SF-10002",
			"ItemName" : "SPRITE",
			"ItemType" : "citItems",
			"ItemGroup" : "Plastic Semi Product"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 79,
			"ItemCode" : "SF-10003",
			"ItemName" : "FANTA",
			"ItemType" : "citItems",
			"ItemGroup" : "Plastic Semi Product"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 80,
			"ItemCode" : "TR0001",
			"ItemName" : "Travel Expense per 100 Kms",
			"ItemType" : "citTravel",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 81,
			"ItemCode" : "VAN001",
			"ItemName" : "Delivery Van",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 82,
			"ItemCode" : "Z00001",
			"ItemName" : "Tablet PC 64GB Black",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		},
		{
			"CampaignNumber" : 2,
			"CampaignLineNumber" : 83,
			"ItemCode" : "Z00002",
			"ItemName" : "Tablet PC 64GB White",
			"ItemType" : "citItems",
			"ItemGroup" : "Items"
		}
	],
	"CampaignPartners" : []
}
];

function toISODateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateValue(value: string): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function formatDateDisplay(value: string): string {
  const date = parseDateValue(value);
  if (!date) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
}

function DatePickerField({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-7 justify-start px-2 text-left font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-1.5 h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{value ? formatDateDisplay(value) : "DD.MM.YYYY"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={parseDateValue(value)} onSelect={(date) => onChange(date ? toISODateString(date) : "")} />
      </PopoverContent>
    </Popover>
  );
}

function FieldRow({
  label,
  labelWidth = "130px",
  children,
}: {
  label: string;
  labelWidth?: string;
  children: React.ReactNode;
}) {
  const fieldName = label.replace(/[^a-z0-9]/gi, "");
  const settings = getFieldSettings(500, "headerFieds", fieldName);
  if (settings.visible === false) return null;
  const field = React.isValidElement(children)
    ? React.cloneElement(children as React.ReactElement<any>, { disabled: settings.enable === false })
    : children;
  return (
    <div className="grid items-center gap-2" style={{ gridTemplateColumns: `${labelWidth} 1fr` }}>
      <label className="text-sm">{label}</label>
      {field}
    </div>
  );
}

const COL = [
  { key: "Internal", label: "Internal", width: 70 },
  { key: "BPCode", label: "BP Code", width: 110 },
  { key: "BPName", label: "BP Name", width: 150 },
  { key: "CreateActivity", label: "Create Activity", width: 100 },
  { key: "AssignTo", label: "Assign To", width: 90 },
  { key: "Name", label: "Name", width: 110 },
  { key: "BPGroup", label: "BP Group", width: 110 },
  { key: "Industry", label: "Industry", width: 100 },
  { key: "Status", label: "Status", width: 90 },
  { key: "Contact", label: "Contact", width: 90 },
  { key: "FirstName", label: "First Name", width: 100 },
  { key: "MiddleName", label: "Middle Name", width: 110 },
  { key: "LastName", label: "Last Name", width: 100 },
  { key: "Title", label: "Title", width: 80 },
  { key: "Position", label: "Position", width: 100 },
  { key: "Email", label: "E-Mail", width: 140 },
  { key: "Telephone", label: "Telephone", width: 110 },
  { key: "MobilePhone", label: "Mobile Phone", width: 110 },
  { key: "Fax", label: "Fax", width: 90 },
  { key: "Address", label: "Address", width: 120 },
  { key: "AddressID", label: "Address ID", width: 100 },
  { key: "Response", label: "Response", width: 90 },
  { key: "ResponseType", label: "Response Type", width: 120 },
  { key: "FederalTaxID", label: "Federal Tax ID", width: 120 },
  { key: "StreetNo", label: "Street No.", width: 100 },
  { key: "DocumentType", label: "Document Type", width: 120 },
  { key: "ShowBPDocuments", label: "Show BP Documents", width: 130 },
  { key: "DocumentNumber", label: "Document Number", width: 130 },
] as const;


export default function CampaignPage() {
  const { user } = useAuth();
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
  } = useForm<CampaignRecord>({ defaultValues: makeEmptyForm() });

  const {
    fields: bpFields,
    append: appendBP,
    remove: removeBP,
  } = useFieldArray({ control, name: "TargetBPs" });

  const {
    fields: itemFields,
    append: appendItem,
    remove: removeItem,
  } = useFieldArray({ control, name: "Items" });

  const {
    fields: partnerFields,
    append: appendPartner,
    remove: removePartner,
  } = useFieldArray({ control, name: "Partners" });

  const [campaigns, setCampaigns] = useState<(CampaignRecord & { id: string })[]>([]);
  const [rawCampaignsByNo, setRawCampaignsByNo] = useState<Record<string, any>>({});
  const [selectedBPIndex, setSelectedBPIndex] = useState<number | null>(null);
  const [findValue, setFindValue] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [modalSearchValue, setModalSearchValue] = useState("");
  const [selectedListNumber, setSelectedListNumber] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const attachmentFileInputRef = useRef<HTMLInputElement>(null);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<number | null>(null);
  const [isPayloadModalOpen, setIsPayloadModalOpen] = useState(false);
  const [payloadPreview, setPayloadPreview] = useState<string>("");
  const [isExistingDocument, setIsExistingDocument] = useState(false);
  const [isBusinessPartnerPickerOpen, setIsBusinessPartnerPickerOpen] = useState(false);
  const [businessPartnerPickerIndex, setBusinessPartnerPickerIndex] = useState<number | null>(null);
  const [campaignContactOptions, setCampaignContactOptions] = useState<{ value: string; label: string; cardCode: string }[]>([]);
  const [businessPartnerGroupOptions, setBusinessPartnerGroupOptions] = useState<{ value: string; label: string; type: string }[]>([]);
  const [campaignResponseOptions, setCampaignResponseOptions] = useState<{ value: string; label: string }[]>([]);
  const currentUserName = user?.fullName || user?.userName || "";

  const displayCampaignOwner = (owner: string) => {
    if (!owner) return currentUserName;
    return user?.empId && String(owner) === String(user.empId) ? currentUserName : owner;
  };
  const isCurrentCampaignUser = (value: string) =>
    [user?.sapUserId, user?.empId, user?.userCode]
      .filter((identity) => identity != null && identity !== "")
      .some((identity) => String(identity) === value);
  const displayCampaignRecord = async (record: CampaignRecord & { id: string }) => {
    const targetBPs = await Promise.all(record.TargetBPs.map(async (bp) => {
      let resolvedBP = bp;
      if (bp.BPCode && !bp.BPName) {
        try {
          const partner = await getBusinessPartnerByCode(bp.BPCode);
          if (partner) resolvedBP = { ...bp, BPName: partner.CardName };
        } catch (error) {
          console.error("Campaign Business Partner lookup failed:", error);
        }
      }
      return {
        ...resolvedBP,
        Name: isCurrentCampaignUser(resolvedBP.Name) ? currentUserName : resolvedBP.Name,
      };
    }));
    return { ...record, Owner: displayCampaignOwner(record.Owner), TargetBPs: targetBPs };
  };

  const resolveCampaignBPName = async (index: number, code: string) => {
    const normalizedCode = code.trim();
    const codePath = `TargetBPs.${index}.BPCode` as const;
    const namePath = `TargetBPs.${index}.BPName` as const;
    if (!normalizedCode) {
      setValue(namePath, "");
      return;
    }
    try {
      const partner = await getBusinessPartnerByCode(normalizedCode);
      setValue(namePath, partner?.CardName ?? "");
      if (partner) {
        setValue(codePath, partner.CardCode);
        const contactPath = `TargetBPs.${index}.Contact` as const;
        const selectedContact = getValues(contactPath);
        if (selectedContact && !campaignContactOptions.some((contact) => contact.value === selectedContact && contact.cardCode === partner.CardCode)) {
          setValue(contactPath, "");
        }
      } else {
        setValue(`TargetBPs.${index}.Contact`, "");
      }
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Business Partner details could not be loaded.");
    }
  };

  const handleChooseCampaignBP = (
    partner: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerLookup,
    contact: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerContactLookup | null,
  ) => {
    if (businessPartnerPickerIndex == null) return;
    const index = businessPartnerPickerIndex;
    setValue(`TargetBPs.${index}.BPCode`, partner.CardCode);
    setValue(`TargetBPs.${index}.BPName`, partner.CardName);
    setValue(`TargetBPs.${index}.Contact`, contact ? String(contact.InternalCode) : "");
    setValue(`TargetBPs.${index}.FirstName`, contact?.FirstName ?? "");
    setValue(`TargetBPs.${index}.MiddleName`, contact?.MiddleName ?? "");
    setValue(`TargetBPs.${index}.LastName`, contact?.LastName ?? contact?.Name ?? "");
    setBusinessPartnerPickerIndex(null);
  };

  useEffect(() => {
    if (currentUserName && !isExistingDocument) setValue("Owner", currentUserName);
  }, [currentUserName, isExistingDocument, setValue]);

  useEffect(() => {
    let active = true;
    getBpChannelContactOptions().then((contacts) => {
      if (!active) return;
      setCampaignContactOptions(contacts.flatMap((contact) => {
        const value = String(contact.InternalCode ?? contact.ContactPersonCode ?? "");
        const label = [contact.FirstName, contact.MiddleName, contact.LastName].filter(Boolean).join(" ") || String(contact.Name ?? value);
        const cardCode = String(contact.CardCode ?? "").trim();
        return value && cardCode ? [{ value, label, cardCode }] : [];
      }));
    }).catch((error) => console.error("Load Campaign contacts Error:", error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getCampaignResponseTypes().then((responses) => {
      if (!active) return;
      setCampaignResponseOptions(responses
        .filter((response) => response.IsActive == null || response.IsActive === "tYES")
        .map((response) => ({ value: response.ResponseType, label: response.ResponseTypeDescription }))
        .filter((response) => response.value && response.label));
    }).catch((error) => console.error("Load Campaign response types Error:", error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getBusinessPartnerGroups().then((groups) => {
      if (!active) return;
      setBusinessPartnerGroupOptions(groups.map((group) => ({
        value: String(group.Name ?? ""),
        label: String(group.Name ?? ""),
        type: String(group.Type ?? ""),
      })).filter((group) => group.value));
    }).catch((error) => console.error("Load Business Partner groups Error:", error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const localCampaigns = readLocalCampaigns();
    if (localCampaigns.length) setCampaigns(localCampaigns);
    const loadCampaigns = async () => {
      try {
        const apiCampaigns = await getCampaigns();
        if (cancelled) return;
        const source = apiCampaigns;
        const mapped = source.map((campaign: any) =>
          "CampaignNumber" in campaign ? mapRawCampaignToRecord(campaign) : campaign
        );
        const byNumber = new Map(mapped.map((campaign) => [campaign.CampaignNo, campaign]));
        localCampaigns.forEach((campaign) => byNumber.set(campaign.CampaignNo, campaign));
        setCampaigns(Array.from(byNumber.values()));

        const rawByNo: Record<string, any> = {};
        source.forEach((campaign: any) => {
          if ("CampaignNumber" in campaign) {
            rawByNo[String(campaign.CampaignNumber)] = campaign;
          }
        });
        setRawCampaignsByNo(rawByNo);
      } catch (error) {
        if (cancelled) return;
        setCampaigns(localCampaigns);
        toast.error(getSapErrorMessage(error) || "Campaigns could not be loaded from the API.");
      } finally {
        if (!cancelled) reset(makeEmptyForm());
      }
    };
    void loadCampaigns();
    return () => {
      cancelled = true;
    };
  }, []);

  const watchedTargetGroupType = watch("TargetGroupType");
  const watchedTargetBPs = watch("TargetBPs");

  const handleAddRow = () => {
    appendBP({ ...EMPTY_TARGET_BP });
    setSelectedBPIndex(bpFields.length); 
  };

  const handleRemoveRow = (index: number) => {
    removeBP(index);
    setSelectedBPIndex((prev) => (prev === index ? null : prev));
  };

  const onValidSubmit = async (data: CampaignRecord) => {
    const number = data.CampaignNo?.trim() || "";
    const exists = isExistingDocument
      && !!number
      && campaigns.some((campaign) => campaign.CampaignNo === number);
    const existingNumbers = new Set(campaigns.map((campaign) => campaign.CampaignNo));
    const record = {
      ...data,
      CampaignNo: number,
      id: exists ? campaigns.find((c) => c.CampaignNo === number)!.id : `c-${Date.now()}`,
    };
    const payload = buildPayload(record);

    try {
      const response = exists
        ? await patchCampaign(number, { ...payload, CampaignNumber: Number(number) })
        : await postCampaign(payload);
      const responseRecord =
        response && typeof response === "object" && !Array.isArray(response)
          ? response as Record<string, unknown>
          : {};
      let savedNumber = String(
        responseRecord.CampaignNumber ??
          responseRecord.CampaignNo ??
          responseRecord.Code ??
          number,
      );
      let refreshedRecords: (CampaignRecord & { id: string })[] | undefined;
      try {
        const refreshed = await getCampaigns();
        if (refreshed.length) {
          refreshedRecords = refreshed.map((campaign: any) =>
            "CampaignNumber" in campaign
              ? mapRawCampaignToRecord(campaign)
              : { ...campaign, id: `c-${campaign.CampaignNo ?? campaign.CampaignNumber}` } as CampaignRecord & { id: string },
          );
          if (!savedNumber && !exists) {
            const matchingNewRecords = refreshedRecords.filter((campaign) =>
              !existingNumbers.has(campaign.CampaignNo) &&
              campaign.CampaignName === record.CampaignName &&
              campaign.StartDate === record.StartDate &&
              campaign.EndDate === record.EndDate &&
              campaign.Remarks === record.Remarks,
            );
            if (matchingNewRecords.length === 1) {
              savedNumber = matchingNewRecords[0].CampaignNo;
            }
          }
        }
      } catch (refreshError) {
        toast.warning(`Campaign saved, but the campaign list could not be refreshed: ${getSapErrorMessage(refreshError)}`);
      }

      if (!savedNumber) {
        if (refreshedRecords) setCampaigns(refreshedRecords);
        toast.error("Campaign was saved, but the API did not return its Campaign No. Refresh the list before editing it.");
        return;
      }
      const savedRecord: StoredCampaignRecord = {
        ...(refreshedRecords?.find((campaign) => campaign.CampaignNo === savedNumber) ?? {} as StoredCampaignRecord),
        ...record,
        CampaignNo: savedNumber,
        id: record.id,
      };
      storeLocalCampaign(savedRecord);
      setCampaigns((current) => {
        const byNumber = new Map((refreshedRecords ?? current).map((campaign) => [campaign.CampaignNo, campaign]));
        current.forEach((campaign) => {
          if (!byNumber.has(campaign.CampaignNo)) byNumber.set(campaign.CampaignNo, campaign);
        });
        byNumber.set(savedNumber, savedRecord);
        return Array.from(byNumber.values());
      });
      reset(await displayCampaignRecord(savedRecord));
      setIsExistingDocument(true);
      toast.success(`Campaign ${savedNumber} ${exists ? "updated" : "added"} successfully!`);
    } catch (error) {
      toast.error(getSapErrorMessage(error) || `Campaign ${number} could not be saved.`);
    }
  };

  const onInvalidSubmit = () => {
    toast.error("Please enter a Campaign Name.");
  };

  const handleCancel = () => {
    reset(makeEmptyForm());
    if (currentUserName) setValue("Owner", currentUserName);
    setSelectedBPIndex(null);
    setIsExistingDocument(false);
  };

  const handleSearch = async () => {
    const search = searchValue.trim();
    if (!search) {
      toast.error("Please enter a Campaign No.");
      return;
    }
    let found = campaigns.find((campaign) => campaign.CampaignNo === search);
    if (!found) {
      try {
        const response = await getCampaign(search);
        const responseRecord =
          response && typeof response === "object" && !Array.isArray(response)
            ? response as Record<string, unknown>
            : {};
        const nested =
          responseRecord.Value ??
          responseRecord.value ??
          responseRecord.Campaign ??
          responseRecord.campaign;
        const raw = Array.isArray(nested)
          ? nested[0]
          : nested && typeof nested === "object"
            ? nested
            : Array.isArray(response)
              ? response[0]
              : response;
        if (raw && typeof raw === "object" && !Array.isArray(raw)) {
          const rawRecord = raw as Record<string, unknown>;
          found = "CampaignNumber" in rawRecord
            ? mapRawCampaignToRecord(rawRecord as unknown as RawCampaign)
            : { ...rawRecord, id: `c-${rawRecord.CampaignNo ?? search}` } as CampaignRecord & { id: string };
          setCampaigns((current) =>
            current.some((campaign) => campaign.CampaignNo === found?.CampaignNo)
              ? current
              : [...current, found as CampaignRecord & { id: string }],
          );
        }
      } catch (error) {
        toast.error(getSapErrorMessage(error) || `Campaign "${search}" not found.`);
        return;
      }
    }
    if (found) {
      reset(await displayCampaignRecord(found));
      setIsExistingDocument(true);
      toast.success("Campaign loaded successfully.");
    } else {
      toast.error(`Campaign "${searchValue}" not found.`);
    }
  };

  const openListModal = () => {
    setModalSearchValue("");
    setSelectedListNumber(null);
    setIsListModalOpen(true);
  };

  const filteredListCampaigns = campaigns.filter((c) => {
    const search = modalSearchValue.trim().toLowerCase();
    if (!search) return true;
    return (
      c.CampaignNo.toLowerCase().includes(search) ||
      c.CampaignName.toLowerCase().includes(search) ||
      c.CampaignType.toLowerCase().includes(search)
    );
  });

  const handleChooseSelected = async () => {
    const found = campaigns.find((c) => c.CampaignNo === selectedListNumber);
    if (!found) {
      toast.error("Select a row first.");
      return;
    }
    reset(await displayCampaignRecord(found));
    setIsExistingDocument(true);
    setSearchValue(found.CampaignNo);
    setIsListModalOpen(false);
    toast.success("Campaign loaded successfully.");
  };

  const findLower = findValue.trim().toLowerCase();
  const visibleBPIndexes = bpFields
    .map((_, idx) => idx)
    .filter((idx) => {
      if (!findLower) return true;
      const row = watchedTargetBPs?.[idx];
      if (!row) return true;
      return (
        row.BPCode.toLowerCase().includes(findLower) ||
        row.BPName.toLowerCase().includes(findLower) ||
        row.Name.toLowerCase().includes(findLower)
      );
    });

  const handleBrowseAttachment = () => attachmentFileInputRef.current?.click();

  const handleDisplayAttachment = () => {
    const attachment = attachments.find((a) => a.id === selectedAttachmentId);
    if (!attachment) {
      toast.error("Please select an attachment to display.");
      return;
    }
    if (!attachment.file) {
      toast.error("No file available to display for this attachment.");
      return;
    }
    const url = URL.createObjectURL(attachment.file);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleDeleteAttachment = () => {
    if (selectedAttachmentId == null) {
      toast.error("Please select an attachment to delete.");
      return;
    }
    setAttachments((prev) => prev.filter((a) => a.id !== selectedAttachmentId));
    setSelectedAttachmentId(null);
    toast.info("Attachment deleted.");
  };

  const handleAttachmentFieldChange = (id: number, field: "FreeText", value: string) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const handleAttachmentCopyToTargetChange = (id: number, value: boolean) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, CopyToTarget: value } : a)));
  };

  const handleRemoveAttachmentRow = (id: number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setSelectedAttachmentId((prev) => (prev === id ? null : prev));
  };

  const handleAttachmentFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newAttachment: Attachment = {
      id: attachments.length ? attachments[attachments.length - 1].id + 1 : 1,
      TargetPath: `C:\\Program Files\\SAP\\SAP Business One`,
      FileName: file.name,
      AttachmentDate: toISODateString(new Date()),
      FreeText: "",
      CopyToTarget: false,
      file,
    };

    setAttachments((prev) => [...prev, newAttachment]);
    setSelectedAttachmentId(newAttachment.id);
    toast.success("Attachment added.");
    e.target.value = "";
  };

  const buildPayload = (data: CampaignRecord) => {
    const targetBPs = data.TargetBPs
      .map((bp) => ({
        ...bp,
        BPCode: bp.BPCode.trim(),
        BPName: bp.BPName.trim(),
        Contact: bp.Contact.trim(),
      }))
      .filter((bp) => bp.BPCode || bp.BPName || bp.Contact);

    return {
      CampaignName: data.CampaignName,
      CampaignType: data.CampaignType ? CAMPAIGN_TYPE_REVERSE_MAP[data.CampaignType] ?? null : null,
      TargetGroup: data.TargetGroup || null,
      Owner: data.Owner
        ? Number(data.Owner) || (data.Owner === currentUserName ? Number(user?.empId) || null : null)
        : null,
      Status: data.Status ? STATUS_REVERSE_MAP[data.Status] ?? null : null,
      StartDate: data.StartDate ? `${data.StartDate}T00:00:00Z` : null,
      FinishDate: data.EndDate ? `${data.EndDate}T00:00:00Z` : null,
      Remarks: data.Remarks || "",
      GeneratedByWizard: data.CreatedByWizard ? "tYES" : "tNO",
      AttachementsEntry: null,
      TargetGroupType: data.TargetGroupType === "Customer" ? "tgtCustomer" : "tgtVendor",
 
      CampaignBusinessPartners: targetBPs.map((bp, idx) => ({
          CampaignNumber: data.CampaignNo ? Number(data.CampaignNo) : null,
          CampaignLineNumber: idx + 1,
          BPCode: bp.BPCode || null,
          BPName: bp.BPName || null,
          BPGroupName: bp.BPGroup || null,
          BPIndustryName: bp.Industry || null,
          BPStatus: bp.Status || null,
          ContactCode: bp.Contact || null,
          ContactTitle: bp.Title || null,
          ContactPosition: bp.Position || null,
          ContactEmail: bp.Email || null,
          ContactTelephone: bp.Telephone || null,
          ContactMobile: bp.MobilePhone || null,
          ContactFax: bp.Fax || null,   
          ContactAddress: bp.Address || null,
          Response: bp.Response ? "tYES" : "tNO",
          RelatedSalesOpportunity: null,
          Street: null,
          Block: null,
          City: null,
          ZipCode: null,
          County: null,
          State: null,
          Country: null,
          Building: null,
          DocType: bp.DocumentType ? DOC_TYPE_REVERSE_MAP[bp.DocumentType] ?? "ldtEmptyLink" : "ldtEmptyLink",
          IsShowLinkedDoc: bp.ShowBPDocuments ? "tYES" : "tNO",
          DocNumber: bp.DocumentNumber || null,
          DocEntry: null,
          FirstName: bp.FirstName || null,
          MiddleName: bp.MiddleName || null,
          LastName: bp.LastName || null,
          AddressID: bp.AddressID || null,
          AddressType: null,
          AddressName2: null,
          AddressName3: null,
          FederalTaxID: bp.FederalTaxID || null,
          StreetNo: bp.StreetNo || null,
          CreateActivity: bp.CreateActivity ? "tYES" : "tNO",
          AssignTo: bp.AssignTo ? ASSIGN_TO_REVERSE_MAP[bp.AssignTo] ?? "catUser" : "catUser",
          AssignName: bp.Name
            ? bp.Name === currentUserName
              ? (user?.sapUserId ?? Number(user?.userCode)) || null
              : bp.Name
            : null,
          ResponseType: bp.ResponseType || null,
        })),

      CampaignItems: data.Items
        .filter((i) => i.ItemNo)
        .map((item, idx) => ({
          CampaignNumber: data.CampaignNo ? Number(data.CampaignNo) : null,
          CampaignLineNumber: idx + 1,
          ItemCode: item.ItemNo,
          ItemName: item.ItemDescription || null,
          ItemType: item.ItemType || "citItems",
          ItemGroup: item.ItemGroup || null,
        })),

      CampaignPartners: data.Partners
        .filter((p) => p.Name)
        .map((p, idx) => ({
          CampaignNumber: data.CampaignNo ? Number(data.CampaignNo) : null,
          CampaignLineNumber: idx + 1,
          Name: p.Name,
          Relationship: p.Relationship || null,
          RelatedBP: p.RelatedBP || null,
          Remarks: p.Remarks || null,
        })),
    };
  };

  const handleShowPayload = () => {
    const data = getValues();
    const payload = buildPayload(data);
    setPayloadPreview(JSON.stringify(payload, null, 2));
    setIsPayloadModalOpen(true);
  };

  return (
    <CRMDocumentLayout
      title="Campaign"
      defaultValues={makeEmptyForm()}
      reset={reset}
      actions={
        <CRMRecordActions
          value={searchValue}
          onValueChange={setSearchValue}
          onSearch={handleSearch}
          onOpenList={openListModal}
        />
      }
    >

      <BusinessPartnerLookupDialog
        open={isBusinessPartnerPickerOpen}
        onOpenChange={setIsBusinessPartnerPickerOpen}
        onSelect={handleChooseCampaignBP}
      />

      <Dialog open={isListModalOpen} onOpenChange={setIsListModalOpen}>
        <DialogContent className="max-w-xl p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">Select Campaign</DialogTitle>
          </DialogHeader>

          <div className="px-6 pt-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search Campaign..."
                  value={modalSearchValue}
                  onChange={(e) => setModalSearchValue(e.target.value)}
                  className="h-9 pl-9"
                />
              </div>
              <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="max-h-[50vh] overflow-auto px-6 py-3">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#1f1f1f] text-left text-white text-xs font-semibold uppercase tracking-wide text-muted-foreground ">
                  <th className="border-b px-3 py-2">Campaign No.</th>
                  <th className="border-b px-3 py-2 ">Campaign Name</th>
                  <th className="border-b px-3 py-2">Type</th>
                  <th className="border-b px-3 py-2">Status</th>
                  <th className="border-b px-3 py-2">Start Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredListCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-muted-foreground">
                      No campaigns found.
                    </td>
                  </tr>
                ) : (
                  filteredListCampaigns.map((c) => {
                    const isSelected = selectedListNumber === c.CampaignNo;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setSelectedListNumber(c.CampaignNo)}
                        onDoubleClick={handleChooseSelected}
                        className={`cursor-pointer transition-colors ${isSelected ? "bg-muted" : "hover:bg-muted/50"}`}
                      >
                        <td className="border-b px-3 py-2">{c.CampaignNo}</td>
                        <td className="border-b px-3 py-2">{c.CampaignName}</td>
                        <td className="border-b px-3 py-2">{c.CampaignType}</td>
                        <td className="border-b px-3 py-2">{c.Status}</td>
                        <td className="border-b px-3 py-2">{c.StartDate ? formatDateDisplay(c.StartDate) : ""}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setIsListModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleChooseSelected} disabled={selectedListNumber == null}>
              Choose Selected
            </Button>
          </div>
        </DialogContent>
      </Dialog>

  
      <Dialog open={isPayloadModalOpen} onOpenChange={setIsPayloadModalOpen}>
        <DialogContent className="max-w-2xl p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">Campaign Payload</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-auto px-6 py-4">
            <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">
              {payloadPreview}
            </pre>
          </div>
          <div className="flex items-center justify-end gap-2 border-t px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(payloadPreview);
                toast.success("Payload copied to clipboard.");
              }}
            >
              Copy
            </Button>
            <Button type="button" onClick={() => setIsPayloadModalOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

              
      <form onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}>
        <div className="bg-white px-6 py-6">
          <div className="mb-3">
            <FieldRow label="Target Group Type">
              <div className="flex items-center gap-5">
                <label className="flex cursor-pointer items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    value="Customer"
                    className="h-3.5 w-3.5 accent-foreground"
                    checked={watchedTargetGroupType === "Customer"}
                    {...register("TargetGroupType")}
                  />
                  Customer
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    value="Vendor"
                    className="h-3.5 w-3.5 accent-foreground"
                    checked={watchedTargetGroupType === "Vendor"}
                    {...register("TargetGroupType")}
                  />
                  Vendor
                </label>
              </div>
            </FieldRow>
          </div>
          <div className="grid grid-cols-2 gap-x-10">
            <div className="space-y-3">
              <FieldRow label="Campaign No.">
                <Input {...register("CampaignNo")} className="h-7 w-48 bg-muted" readOnly />
              </FieldRow>

              <FieldRow label="Campaign Type">
                <Controller
                  control={control}
                  name="CampaignType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-48">
                        <SelectValue placeholder="Select Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="E-Mail">E-Mail</SelectItem>
                        <SelectItem value="Mail">Mail</SelectItem>
                        <SelectItem value="Fax">Fax</SelectItem>
                        <SelectItem value="Phone Call">Phone Call</SelectItem>
                        <SelectItem value="Meeting">Meeting</SelectItem>
                        <SelectItem value="SMS">SMS</SelectItem>
                        <SelectItem value="Web">Web</SelectItem>
                        <SelectItem value="Others">Others</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>

              <FieldRow label="Owner">
                <Input {...register("Owner")} className="h-7 w-48" />
              </FieldRow>

              <FieldRow label="Start Date">
                <Controller
                  control={control}
                  name="StartDate"
                  render={({ field }) => <DatePickerField value={field.value} onChange={field.onChange} className="w-48" />}
                />
              </FieldRow>

              <div className="grid items-start gap-2" style={{ gridTemplateColumns: "130px 1fr" }}>
                <label className="pt-1 text-sm">Remarks</label>
                <Textarea {...register("Remarks")} className="h-20 w-[420px] resize-none" />
              </div>

              <div
  className="grid items-center gap-0 pt-1"
  style={{ gridTemplateColumns: "130px 1fr" }}
>
  <span />
  <div className="flex items-center gap-2">
   <Checkbox
  checked={watch("CreatedByWizard")}
  onCheckedChange={(checked) => {
    setValue("CreatedByWizard", Boolean(checked));
  }}
  className="border-2 border-black"
/>
    <label className="text-sm text-muted-foreground">
      Created by Campaign Generation Wizard
    </label>
  </div>
</div>
</div>

            <div className="space-y-3 justify-self-end">
              <FieldRow label="Campaign Name" labelWidth="110px">
                <Input {...register("CampaignName", { required: true })} className="h-7 w-48" />
              </FieldRow>

              <FieldRow label="Target Group" labelWidth="110px">
                <Input {...register("TargetGroup")} className="h-7 w-48" />
              </FieldRow>

              <FieldRow label="Status" labelWidth="110px">
                <Controller
                  control={control}
                  name="Status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-48">
                        <SelectValue placeholder="Select Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Closed">Closed</SelectItem>
                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>

              <FieldRow label="End Date" labelWidth="110px">
                <Controller
                  control={control}
                  name="EndDate"
                  render={({ field }) => <DatePickerField value={field.value} onChange={field.onChange} className="w-48" />}
                />
              </FieldRow>
            </div>
          </div>
        </div>

        
        <Tabs defaultValue="target-bps" className="mt-2 bg-white px-6 pb-6">
          <TabsList className="h-11 w-fit rounded-xl bg-[#1f1f1f] p-1">
            <TabsTrigger value="target-bps" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Target BPs
            </TabsTrigger>
            <TabsTrigger value="items" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Items
            </TabsTrigger>
            <TabsTrigger value="partners" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Partners
            </TabsTrigger>
            <TabsTrigger value="attachments" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Attachments
            </TabsTrigger>
          </TabsList>

        
          <TabsContent value="target-bps">
            <div className="rounded-md border bg-white">
              <div className="flex items-center gap-2 border-b px-3 py-2">
                <label className="text-xs font-medium  text-black">Find</label>
                <Input value={findValue} onChange={(e) => setFindValue(e.target.value)} className="h-7 w-56" />
                <div className="ml-auto">
                  <Button type="button" variant="outline" size="sm" className="h-7" onClick={handleAddRow}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Add Row
                  </Button>
                </div>
              </div>

              <div className="max-h-[360px] overflow-auto">
                <table className="w-full min-w-[2200px] border-collapse text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr className=" font-semibold bg-[#1f1f1f] text-left text-white">
                      <th className="w-10 border px-2 py-2 text-center">#</th>
                      {COL.map((c) => (
                        <th key={c.key} className="border px-2 py-2" style={{ minWidth: c.width }}>
                          {c.label}
                        </th>
                      ))}
                      <th className="w-8 border px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleBPIndexes.length === 0 ? (
                      <tr>
                        <td colSpan={COL.length + 2} className="py-10 text-center text-muted-foreground">
                          No rows found.
                        </td>
                      </tr>
                    ) : (
                      visibleBPIndexes.map((idx) => {
                        const field = bpFields[idx];
                        const isSelected = selectedBPIndex === idx;
                        return (
                          <tr
                            key={field.id}
                            onClick={() => setSelectedBPIndex(idx)}
                            className={cn("cursor-pointer hover:bg-muted/50", isSelected && "bg-muted")}
                          >
                            <td className="border px-2 py-1 text-center text-muted-foreground">{idx + 1}</td>

                            <td className="border px-2 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                              <Controller
                                control={control}
                                name={`TargetBPs.${idx}.Internal`}
                                render={({ field: f }) => <Checkbox checked={f.value} onCheckedChange={f.onChange} className="border-gray-500 data-[state=checked]:border-gray-700"/>}
                              />
                            </td>

                            <td className="border px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center">
                                <Input
                                  {...register(`TargetBPs.${idx}.BPCode` as const, {
                                    onBlur: (event) => { void resolveCampaignBPName(idx, event.target.value); },
                                  })}
                                  className="h-6 min-w-0 rounded-none border-0 bg-transparent px-1 focus-visible:ring-0"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 shrink-0"
                                  aria-label="Select Business Partner"
                                  onClick={() => {
                                    setBusinessPartnerPickerIndex(idx);
                                    setIsBusinessPartnerPickerOpen(true);
                                  }}
                                >
                                  <Search className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>

                            <td className="border px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                              <Input
                                {...register(`TargetBPs.${idx}.BPName` as const)}
                                className="h-6 rounded-none border-0 bg-muted/60 px-1 focus-visible:ring-0"
                              />
                            </td>

                            <td className="border px-2 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                              <Controller
                                control={control}
                                name={`TargetBPs.${idx}.CreateActivity`}
                                render={({ field: f }) => <Checkbox checked={f.value} onCheckedChange={f.onChange} className="border-gray-500 data-[state=checked]:border-gray-700"/>}
                              />
                            </td>

                            <td className="border px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                              <Controller
                                control={control}
                                name={`TargetBPs.${idx}.AssignTo`}
                                render={({ field: f }) => (
                                  <Select value={f.value} onValueChange={f.onChange}>
                                    <SelectTrigger className="h-6 rounded-none border-0 bg-transparent px-1 focus:ring-0">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="User">User</SelectItem>
                                      <SelectItem value="Team">Team</SelectItem>
                                    </SelectContent>
                                  </Select>
                                )}
                              />
                            </td>

                            {(
                              [
                                "Name", "BPGroup", "Industry", "Status", "Contact", "FirstName", "MiddleName",
                                "LastName", "Title", "Position", "Email", "Telephone", "MobilePhone", "Fax",
                                "Address", "AddressID",
                              ] as const
                            ).map((fieldName) => (
                              <td key={fieldName} className={cn("border px-2 py-1", fieldName === "Contact" || fieldName === "BPGroup" ? "" : "bg-muted/40 text-muted-foreground")}>
                                {fieldName === "BPGroup" ? (
                                  <Controller control={control} name={`TargetBPs.${idx}.BPGroup`} render={({ field: f }) => {
                                    const relevantType = watchedTargetGroupType === "Customer" ? "CustomerGroup" : "VendorGroup";
                                    const options = businessPartnerGroupOptions.filter((group) => group.type.includes(relevantType));
                                    return <Select value={f.value || "none"} onValueChange={(value) => f.onChange(value === "none" ? "" : value)}><SelectTrigger className="h-6 min-w-32 rounded-none border-0 bg-transparent px-1"><SelectValue placeholder="Select group" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{options.map((group) => <SelectItem key={group.value} value={group.value}>{group.label}</SelectItem>)}</SelectContent></Select>;
                                  }} />
                                ) : fieldName === "Contact" ? (
                                  <Controller control={control} name={`TargetBPs.${idx}.Contact`} render={({ field: f }) => {
                                    const options = campaignContactOptions.filter((contact) => contact.cardCode === String(watchedTargetBPs?.[idx]?.BPCode ?? "").trim());
                                    return <Select value={f.value || "none"} onValueChange={(value) => {
                                      const selected = options.find((contact) => contact.value === value);
                                      f.onChange(value === "none" ? "" : value);
                                      if (selected) {
                                        const contact = campaignContactOptions.find((item) => item.value === selected.value && item.cardCode === selected.cardCode);
                                        const parts = contact?.label.split(" ") ?? [];
                                        setValue(`TargetBPs.${idx}.FirstName`, parts[0] ?? "");
                                        setValue(`TargetBPs.${idx}.LastName`, parts.slice(1).join(" "));
                                      }
                                    }}><SelectTrigger className="h-6 min-w-32 rounded-none border-0 bg-transparent px-1"><SelectValue placeholder="Select contact" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{options.map((contact) => <SelectItem key={`${contact.cardCode}-${contact.value}`} value={contact.value}>{contact.label}</SelectItem>)}</SelectContent></Select>;
                                  }} />
                                ) : watchedTargetBPs?.[idx]?.[fieldName]}
                              </td>
                            ))}

                            <td className="border px-2 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                              <Controller
                                control={control}
                                name={`TargetBPs.${idx}.Response`}
                                render={({ field: f }) => <Checkbox checked={f.value} onCheckedChange={f.onChange} className="border-gray-500 data-[state=checked]:border-gray-700" />}
                              />
                            </td>

                            <td className="border px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                              <Controller control={control} name={`TargetBPs.${idx}.ResponseType`} render={({ field: f }) => <Select value={f.value || "none"} onValueChange={(value) => f.onChange(value === "none" ? "" : value)}><SelectTrigger className="h-6 min-w-36 rounded-none border-0 bg-transparent px-1"><SelectValue placeholder="Select response" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{campaignResponseOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}{f.value && !campaignResponseOptions.some((option) => option.value === f.value) && <SelectItem value={f.value}>{f.value}</SelectItem>}</SelectContent></Select>} />
                            </td>
                            <td className="border bg-muted/40 px-2 py-1 text-muted-foreground">
  {watchedTargetBPs?.[idx]?.FederalTaxID}
</td>

<td className="border bg-muted/40 px-2 py-1 text-muted-foreground">
  {watchedTargetBPs?.[idx]?.StreetNo}
</td>

<td className="border px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
  <Controller
    control={control}
    name={`TargetBPs.${idx}.DocumentType`}
    render={({ field: f }) => (
      <Select
        value={f.value || undefined}
        onValueChange={f.onChange}
      >
        <SelectTrigger className="h-6 rounded-none border-0 bg-transparent px-1 focus:ring-0">
          <SelectValue placeholder="" />
        </SelectTrigger>

        <SelectContent>
          {CAMPAIGN_DOCUMENT_GROUPS.map((group, groupIndex) => (
            <React.Fragment key={`campaign-document-group-${groupIndex}`}>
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
</td>
<td
  className="border px-2 py-1 text-center "
  onClick={(e) => e.stopPropagation()}
>
  <Controller
    control={control}
    name={`TargetBPs.${idx}.ShowBPDocuments` as const}
    render={({ field: f }) => (
      <Checkbox
        checked={Boolean(f.value)}
        className="border-gray-500 data-[state=checked]:border-gray-700"
        onCheckedChange={(checked) => f.onChange(checked === true)}
      />
    )}
  />
</td>

<td className="border bg-muted/40 px-2 py-1 text-muted-foreground">
  {watchedTargetBPs?.[idx]?.DocumentNumber}
</td>

                            <td className="border px-1 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleRemoveRow(idx)}>
                                <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

        
          <TabsContent value="items">
            <div className="rounded-md border bg-white">
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead className="sticky top-0 bg-muted">
                    <tr className="font-semibold bg-[#1f1f1f] text-left text-white">
                      <th className="w-10 border px-2 py-2 text-center">#</th>
                      <th className="border px-2 py-2" style={{ width: "26%" }}>Item No.</th>
                      <th className="border px-2 py-2" style={{ width: "40%" }}>Item Description</th>
                      <th className="border px-2 py-2" style={{ width: "17%" }}>Item Type</th>
                      <th className="border px-2 py-2" style={{ width: "17%" }}>Item Group</th>
                      <th className="w-8 border px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {itemFields.map((field, idx) => (
                      <tr key={field.id} className="hover:bg-muted/40">
                        <td className="border px-2 py-1 text-center text-muted-foreground">{idx + 1}</td>
                        <td className="border px-1 py-0.5">
                          <Input {...register(`Items.${idx}.ItemNo` as const)} className="h-7 rounded-none border-0 bg-transparent px-1 focus-visible:ring-1" />
                        </td>
                        <td className="border px-1 py-0.5">
                          <Input {...register(`Items.${idx}.ItemDescription` as const)} className="h-7 rounded-none border-0 bg-transparent px-1 focus-visible:ring-1" />
                        </td>
                        <td className="border bg-muted/40 px-2 py-1 text-muted-foreground">{field.ItemType}</td>
                        <td className="border bg-muted/40 px-2 py-1 text-muted-foreground">{field.ItemGroup}</td>
                        <td className="border px-1 py-1 text-center">
                          <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeItem(idx)}>
                            <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t px-3 py-2">
                <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => appendItem({ ...EMPTY_ITEM })}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Row
                </Button>
              </div>
            </div>
          </TabsContent>

          
          <TabsContent value="partners">
            <div className="rounded-md border bg-white">
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead className="sticky top-0 bg-muted">
                    <tr className="font-semibold bg-[#1f1f1f] text-left text-white">
                      <th className="w-10 border px-2 py-2 text-center">#</th>
                      <th className="border px-2 py-2" style={{ width: "22%" }}>Name</th>
                      <th className="border px-2 py-2" style={{ width: "22%" }}>Relationship</th>
                      <th className="border px-2 py-2" style={{ width: "28%" }}>Related BP</th>
                      <th className="border px-2 py-2" style={{ width: "28%" }}>Remarks</th>
                      <th className="w-8 border px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {partnerFields.map((field, idx) => (
                      <tr key={field.id} className="hover:bg-muted/40">
                        <td className="border px-2 py-1 text-center text-muted-foreground">{idx + 1}</td>

                       <td className="border px-1 py-0.5">
  {idx === 0 ? (
    <Controller
      control={control}
      name={`Partners.${idx}.Name`}
      render={({ field: f }) => (
        <Select value={f.value || undefined} onValueChange={f.onChange}>
          <SelectTrigger className="h-7 rounded-none border-0 bg-transparent px-1 focus:ring-1">
            <SelectValue  />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="Contact 1">Contact 1</SelectItem>
            <SelectItem value="Contact 2">Contact 2</SelectItem>
          </SelectContent>
        </Select>
      )}
    />
  ) : (
    <span className="px-1 text-sm">
      {field.Name}
    </span>
  )}
</td>

<td className="border px-1 py-0.5">
  {idx === 0 ? (
    <Controller
      control={control}
      name={`Partners.${idx}.Relationship`}
      render={({ field: f }) => (
        <Select value={f.value || undefined} onValueChange={f.onChange}>
          <SelectTrigger className="h-7 rounded-none border-0 bg-transparent px-1 focus:ring-1">
            <SelectValue  />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="Partner">Partner</SelectItem>
            <SelectItem value="Reseller">Reseller</SelectItem>
            <SelectItem value="Referral">Referral</SelectItem>
            <SelectItem value="Vendor">Vendor</SelectItem>
          </SelectContent>
        </Select>
      )}
    />
  ) : (
    <span className="px-1 text-sm">
      {field.Relationship}
    </span>
  )}
</td>
                    
                        <td className="border bg-muted/40 px-2 py-1 text-muted-foreground">{field.RelatedBP}</td>

                        <td className="border px-1 py-0.5">
                          <Input {...register(`Partners.${idx}.Remarks` as const)} className="h-7 rounded-none border-0 bg-transparent px-1 focus-visible:ring-1" />
                        </td>

                        <td className="border px-1 py-1 text-center">
                          <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => removePartner(idx)}>
                            <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t px-3 py-2">
                <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => appendPartner({ ...EMPTY_PARTNER })}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Row
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="attachments">
            <div className="rounded-md border bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#1f1f1f] text-left text-white text-xs font-semibold uppercase tracking-wide ">
                      <th className="w-10 border-b px-3 py-3 text-center">#</th>
                      <th className="border-b px-3 py-3">Target Path</th>
                      <th className="border-b px-3 py-3">File Name</th>
                      <th className="border-b px-3 py-3">Attachment Date</th>
                      <th className="border-b px-3 py-3">Free Text</th>
                      <th className="border-b px-3 py-3 text-center">Copy to Target</th>
                      <th className="w-10 border-b px-3 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {attachments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <FolderClosed className="h-10 w-10 opacity-30" />
                            <span className="text-xs font-medium uppercase tracking-wide">No Attachments Found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      attachments.map((attachment, idx) => {
                        const isSelected = selectedAttachmentId === attachment.id;
                        return (
                          <tr
                            key={attachment.id}
                            onClick={() => setSelectedAttachmentId(attachment.id)}
                            className={`cursor-pointer transition-colors hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                          >
                            <td className="border-b px-3 py-2 text-center text-muted-foreground">{idx + 1}</td>
                            <td className="border-b px-3 py-2 text-xs italic text-black-700">{attachment.TargetPath}</td>
                            <td className="border-b px-3 py-2 text-xs font-semibold text-foreground">{attachment.FileName}</td>
                            <td className="border-b px-3 py-2 text-xs text-muted-foreground">{attachment.AttachmentDate}</td>
                            <td className="border-b px-2 py-1" onClick={(e) => e.stopPropagation()}>
                              <Input
                                value={attachment.FreeText}
                                onChange={(e) => handleAttachmentFieldChange(attachment.id, "FreeText", e.target.value)}
                                placeholder="Add comments..."
                                className="h-7 rounded-none border-0 border-b border-input bg-transparent px-1 focus-visible:ring-0 focus-visible:border-primary placeholder:text-muted-foreground/70"
                              />
                            </td>
                            <td className="border-b px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={attachment.CopyToTarget}
                                onCheckedChange={(v) => handleAttachmentCopyToTargetChange(attachment.id, !!v)}
                                className="opacity-60"
                              />
                            </td>
                            <td className="border-b px-2 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemoveAttachmentRow(attachment.id)} title="Remove attachment">
                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <input ref={attachmentFileInputRef} type="file" className="hidden" onChange={handleAttachmentFileSelected} />

              <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
                <Button type="button" variant="outline" size="sm" onClick={handleBrowseAttachment} className="h-8 rounded-full">
                  <FolderOpen className="mr-1 h-4 w-4 text-amber-500" />
                  Browse
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleDisplayAttachment} disabled={selectedAttachmentId == null} className="h-8 rounded-full">
                  <Eye className="mr-1 h-4 w-4 text-blue-500" />
                  Display
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleDeleteAttachment} disabled={selectedAttachmentId == null} className="h-8 rounded-full">
                  <Trash2 className="mr-1 h-4 w-4 text-red-500" />
                  Delete
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        
        <CRMFooter
          onCancel={handleCancel}
          addLabel={isExistingDocument ? "Update" : "Add"}
        />
      </form>
    </CRMDocumentLayout>
  );
}
