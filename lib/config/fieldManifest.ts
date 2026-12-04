import type { FieldCatalogEntry } from "@/types/fieldCatalog.type";
import { DocumentType } from "@/types/master/DocumentType";
import { PURCHASE_LINE_FIELDS, PURCHASE_SERVICE_LINE_FIELDS } from "@/components/purchase/PurchaseItems";
import { PURCHASE_HEADER_FIELDS } from "@/components/purchase/PurchaseVendorHeader";
import { PURCHASE_FOOTER_FIELDS } from "@/components/purchase/PurchaseFooter";
import { SALES_LINE_FIELDS, SALES_SERVICE_LINE_FIELDS, SALES_TAB_FIELDS } from "@/components/sales/shared/DocumentItems";
import { SALES_HEADER_FIELDS } from "@/components/sales/shared/DocumentHeader";
import { SALES_FOOTER_FIELDS } from "@/components/sales/shared/DocumentFooter";
import {
  INVENTORY_GOOD_ISSUE_LINE_FIELDS,
  INVENTORY_TRANSFER_LINE_FIELDS,
  INVENTORY_TRANSFER_REQUEST_LINE_FIELDS,
} from "@/components/Inventory/shared/InvDocumentItems";
import { INVENTORY_GOOD_ISSUE_HEADER_FIELDS, INVENTORY_TRANSFER_HEADER_FIELDS } from "@/components/Inventory/shared/InvDocumentHeader";
import { INVENTORY_FOOTER_FIELDS } from "@/components/Inventory/shared/InvDocumentFooter";
import { PRODUCTION_LINE_FIELDS } from "@/components/production/shared/PRDDocumentItems";
import { PRODUCTION_HEADER_FIELDS } from "@/components/production/shared/PRDDocumentHeader";
import { PRODUCTION_FOOTER_FIELDS } from "@/components/production/shared/PRDDocumentFooter";

export interface DocFieldCatalog {
  header: FieldCatalogEntry[];
  line: FieldCatalogEntry[];
}

function dedupe(entries: FieldCatalogEntry[]): FieldCatalogEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => (seen.has(e.key) ? false : (seen.add(e.key), true)));
}

const PURCHASE_CATALOG: DocFieldCatalog = {
  header: dedupe([...PURCHASE_HEADER_FIELDS, ...PURCHASE_FOOTER_FIELDS]),
  line: dedupe([...PURCHASE_LINE_FIELDS, ...PURCHASE_SERVICE_LINE_FIELDS]),
};

const SALES_CATALOG: DocFieldCatalog = {
  header: dedupe([...SALES_HEADER_FIELDS, ...SALES_TAB_FIELDS, ...SALES_FOOTER_FIELDS]),
  line: dedupe([...SALES_LINE_FIELDS, ...SALES_SERVICE_LINE_FIELDS]),
};

const CRM_ACTIVITY_CATALOG: DocFieldCatalog = {
  header: [
    { key: "Activity", title: "Activity" },
    { key: "Type", title: "Type" },
    { key: "Subject", title: "Subject" },
    { key: "AssignedToRole", title: "Assigned To Role" },
    { key: "AssignedTo", title: "Assigned To" },
    { key: "AssignedBy", title: "Assigned By" },
    { key: "Personal", title: "Personal" },
    { key: "ResourceNo", title: "Resource No." },
    { key: "ActivityType", title: "Activity Type" },
    { key: "CostItem", title: "Cost Item" },
    { key: "FinancialProject", title: "Financial Project" },
    { key: "ProjectNo", title: "Project No." },
    { key: "SubprojectNo", title: "Subproject No." },
    { key: "Stage", title: "Stage" },
    { key: "LinkDraft", title: "Link Draft" },
    { key: "DocumentType", title: "Document Type" },
    { key: "DocumentNumber", title: "Document Number" },
    { key: "ShowDocumentsRelatedToBP", title: "Show Documents Related to BP" },
    { key: "SourceObjectType", title: "Source Object Type" },
    { key: "SourceObjectNo", title: "Source Object No." },
    { key: "PreviousActivity", title: "Previous Activity" },
    { key: "Number", title: "Number" },
    { key: "BPCode", title: "BP Code" },
    { key: "BPName", title: "BP Name" },
    { key: "ContactPerson", title: "Contact Person" },
    { key: "TelephoneNo", title: "Telephone No." },
    { key: "Remarks", title: "Remarks" },
    { key: "StartDate", title: "Start Date" },
    { key: "StartTime", title: "Start Time" },
    { key: "EndDate", title: "End Date" },
    { key: "EndTime", title: "End Time" },
    { key: "Duration", title: "Duration" },
    { key: "Priority", title: "Priority" },
    { key: "MeetingLocation", title: "Meeting Location" },
    { key: "Recurrence", title: "Recurrence" },
    { key: "ReminderEnabled", title: "Reminder" },
    { key: "ReminderValue", title: "Reminder Interval" },
    { key: "Tentative", title: "Tentative" },
    { key: "Inactive", title: "Inactive" },
    { key: "Closed", title: "Closed" },
  ],
  line: [],
};

const CRM_CAMPAIGN_CATALOG: DocFieldCatalog = {
  header: [
    { key: "TargetGroupType", title: "Target Group Type" },
    { key: "CampaignNo", title: "Campaign No." },
    { key: "CampaignType", title: "Campaign Type" },
    { key: "Owner", title: "Owner" },
    { key: "StartDate", title: "Start Date" },
    { key: "Remarks", title: "Remarks" },
    { key: "CreatedByWizard", title: "Created By Wizard" },
    { key: "CampaignName", title: "Campaign Name" },
    { key: "TargetGroup", title: "Target Group" },
    { key: "Status", title: "Status" },
    { key: "EndDate", title: "End Date" },
  ],
  line: [
    { key: "TargetBPs.Internal", title: "Internal" },
    { key: "TargetBPs.BPCode", title: "BP Code" },
    { key: "TargetBPs.BPName", title: "BP Name" },
    { key: "TargetBPs.CreateActivity", title: "Create Activity" },
    { key: "TargetBPs.AssignTo", title: "Assign To" },
    { key: "TargetBPs.Name", title: "Name" },
    { key: "TargetBPs.BPGroup", title: "BP Group" },
    { key: "TargetBPs.Industry", title: "Industry" },
    { key: "TargetBPs.Status", title: "Status" },
    { key: "TargetBPs.Contact", title: "Contact" },
    { key: "TargetBPs.FirstName", title: "First Name" },
    { key: "TargetBPs.MiddleName", title: "Middle Name" },
    { key: "TargetBPs.LastName", title: "Last Name" },
    { key: "TargetBPs.Title", title: "Title" },
    { key: "TargetBPs.Position", title: "Position" },
    { key: "TargetBPs.Email", title: "Email" },
    { key: "TargetBPs.Telephone", title: "Telephone" },
    { key: "TargetBPs.MobilePhone", title: "Mobile Phone" },
    { key: "TargetBPs.Fax", title: "Fax" },
    { key: "TargetBPs.Address", title: "Address" },
    { key: "TargetBPs.AddressID", title: "Address ID" },
    { key: "TargetBPs.Response", title: "Response" },
    { key: "TargetBPs.ResponseType", title: "Response Type" },
    { key: "TargetBPs.FederalTaxID", title: "Federal Tax ID" },
    { key: "TargetBPs.StreetNo", title: "Street No." },
    { key: "TargetBPs.DocumentType", title: "Document Type" },
    { key: "TargetBPs.ShowBPDocuments", title: "Show BP Documents" },
    { key: "TargetBPs.DocumentNumber", title: "Document Number" },
    { key: "Items.ItemNo", title: "Item No." },
    { key: "Items.ItemDescription", title: "Item Description" },
    { key: "Items.ItemType", title: "Item Type" },
    { key: "Items.ItemGroup", title: "Item Group" },
    { key: "Partners.Name", title: "Partner Name" },
    { key: "Partners.Relationship", title: "Relationship" },
    { key: "Partners.RelatedBP", title: "Related BP" },
    { key: "Partners.Remarks", title: "Partner Remarks" },
  ],
};

const CRM_OPPORTUNITY_CATALOG: DocFieldCatalog = {
  header: [
    { key: "OpportunityType", title: "Opportunity Type" },
    { key: "BPCode", title: "BP Code" },
    { key: "BPName", title: "BP Name" },
    { key: "ContactPerson", title: "Contact Person" },
    { key: "TotalAmountInvoiced", title: "Total Amount Invoiced" },
    { key: "BPTerritory", title: "BP Territory" },
    { key: "SalesEmployee", title: "Sales Employee" },
    { key: "Owner", title: "Owner" },
    { key: "DisplayInSystemCurrency", title: "Display in System Currency" },
    { key: "OpportunityName", title: "Opportunity Name" },
    { key: "OpportunityNo", title: "Opportunity No." },
    { key: "Status", title: "Status" },
    { key: "StartDate", title: "Start Date" },
    { key: "ClosingDate", title: "Closing Date" },
    { key: "OpenActivities", title: "Open Activities" },
    { key: "ClosingPercent", title: "Closing Percent" },
    { key: "PredictedClosingIn", title: "Predicted Closing In" },
    { key: "PredictedClosingUnit", title: "Predicted Closing Unit" },
    { key: "PredictedClosingDate", title: "Predicted Closing Date" },
    { key: "PotentialAmount", title: "Potential Amount" },
    { key: "WeightedAmount", title: "Weighted Amount" },
    { key: "GrossProfitPercent", title: "Gross Profit Percent" },
    { key: "GrossProfitTotal", title: "Gross Profit Total" },
    { key: "LevelOfInterest", title: "Level of Interest" },
    { key: "BPChannelCode", title: "BP Channel Code" },
    { key: "BPChannelName", title: "BP Channel Name" },
    { key: "BPChannelContact", title: "BP Channel Contact" },
    { key: "BusinessPartnerProject", title: "Business Partner Project" },
    { key: "InformationSource", title: "Information Source" },
    { key: "Industry", title: "Industry" },
    { key: "Remarks", title: "Remarks" },
    { key: "LinkedDocumentType", title: "Linked Document Type" },
    { key: "LinkedDocumentNumber", title: "Linked Document Number" },
  ],
  line: [
    { key: "InterestRange.Description", title: "Interest Description" },
    { key: "InterestRange.Primary", title: "Primary Interest" },
    { key: "StageRange.StartDate", title: "Stage Start Date" },
    { key: "StageRange.ClosingDate", title: "Stage Closing Date" },
    { key: "StageRange.SalesEmployee", title: "Stage Sales Employee" },
    { key: "StageRange.Stage", title: "Stage" },
    { key: "StageRange.Percentage", title: "Stage Percentage" },
    { key: "StageRange.PotentialAmount", title: "Stage Potential Amount" },
    { key: "StageRange.WeightedAmount", title: "Stage Weighted Amount" },
    { key: "StageRange.ShowBPsDocs", title: "Show BP Documents" },
    { key: "StageRange.DocumentType", title: "Stage Document Type" },
    { key: "StageRange.DocNo", title: "Stage Document No." },
    { key: "StageRange.Owner", title: "Stage Owner" },
    { key: "PartnerRange.Name", title: "Partner Name" },
    { key: "PartnerRange.Relationship", title: "Relationship" },
    { key: "PartnerRange.RelatedBP", title: "Related BP" },
    { key: "PartnerRange.Remarks", title: "Partner Remarks" },
    { key: "CompetitorRange.Name", title: "Competitor Name" },
    { key: "CompetitorRange.ThreatLevel", title: "Threat Level" },
    { key: "CompetitorRange.Remarks", title: "Competitor Remarks" },
    { key: "CompetitorRange.Won", title: "Competitor Won" },
    { key: "ReasonRange.Description", title: "Reason Description" },
  ],
};

const PRODUCTION_CATALOG: DocFieldCatalog = {
  header: dedupe([...PRODUCTION_HEADER_FIELDS, ...PRODUCTION_FOOTER_FIELDS]),
  line: PRODUCTION_LINE_FIELDS,
};

const INVENTORY_GOOD_ISSUE_CATALOG: DocFieldCatalog = {
  header: dedupe([...INVENTORY_GOOD_ISSUE_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS]),
  line: INVENTORY_GOOD_ISSUE_LINE_FIELDS,
};

const INVENTORY_TRANSFER_CATALOG: DocFieldCatalog = {
  header: dedupe([...INVENTORY_TRANSFER_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS]),
  line: INVENTORY_TRANSFER_LINE_FIELDS,
};

const INVENTORY_TRANSFER_REQUEST_CATALOG: DocFieldCatalog = {
  header: dedupe([...INVENTORY_TRANSFER_HEADER_FIELDS, ...INVENTORY_FOOTER_FIELDS]),
  line: INVENTORY_TRANSFER_REQUEST_LINE_FIELDS,
};

const BANKING_LINE_FIELDS: FieldCatalogEntry[] = [
  { key: "documentNo", title: "Document No." },
  { key: "installment", title: "Installment" },
  { key: "documentType", title: "Document Type" },
  { key: "date", title: "Date" },
  { key: "total", title: "Total" },
  { key: "tax", title: "WTax Amount" },
  { key: "balance", title: "Balance Due" },
  { key: "discount", title: "Cash Discount %" },
  { key: "rounding", title: "Total Rounding Amount" },
  { key: "payment", title: "Total Payment" },
  { key: "departments", title: "Departments" },
  { key: "lineOfBusiness", title: "Line of Business" },
];

const BANKING_INCOMING_CATALOG: DocFieldCatalog = {
  header: [
    { key: "code", title: "Code" },
    { key: "name", title: "Name" },
    { key: "partnerType", title: "Partner Type" },
    { key: "partnerAddressType", title: "Address Type" },
    { key: "partnerAddress", title: "Address" },
    { key: "contactPerson", title: "Contact Person" },
    { key: "project", title: "Project" },
    { key: "blanketAgreement", title: "Blanket Agreement" },
    { key: "number", title: "Number" },
    { key: "series", title: "Series" },
    { key: "postingDate", title: "Posting Date" },
    { key: "dueDate", title: "Due Date" },
    { key: "documentDate", title: "Document Date" },
    { key: "reference", title: "Reference" },
    { key: "transactionNo", title: "Transaction No." },
    { key: "taxCode", title: "WTax Code" },
    { key: "taxBase", title: "WTax Base Sum" },
    { key: "branch", title: "Branch" },
    { key: "branchRegNo", title: "Branch Reg. No." },
    { key: "paymentOnAccount", title: "Payment on Account" },
    { key: "accountAmount", title: "Payment on Account Amount" },
    { key: "taxAmount", title: "WTax Amount" },
    { key: "totalDue", title: "Total Amount Due" },
    { key: "remarks", title: "Remarks" },
  ],
  line: BANKING_LINE_FIELDS,
};

const BANKING_OUTGOING_CATALOG: DocFieldCatalog = {
  header: [
    ...BANKING_INCOMING_CATALOG.header,
    { key: "displayMatchingBillingAddress", title: "Matching Billing Address" },
  ],
  line: BANKING_LINE_FIELDS,
};

export function getFieldCatalog(
  url: string,
  objectCode: number | string | undefined
): DocFieldCatalog | null {
  if (url === "/dashboard/CRM/Activity") return CRM_ACTIVITY_CATALOG;
  if (url === "/dashboard/CRM/Campaign") return CRM_CAMPAIGN_CATALOG;
  if (url === "/dashboard/CRM/Opportunity") return CRM_OPPORTUNITY_CATALOG;

  if (objectCode === undefined || objectCode === null || objectCode === "") return null;
  const code = Number(objectCode);
  if (Number.isNaN(code)) return null;

  if (url === "/dashboard/Banking/IncomingPayments" && code === 24) {
    return BANKING_INCOMING_CATALOG;
  }
  if (url === "/dashboard/Banking/OutgoingPayments" && code === 46) {
    return BANKING_OUTGOING_CATALOG;
  }
  if (url.startsWith("/dashboard/purchase")) return PURCHASE_CATALOG;
  if (url.startsWith("/dashboard/sales")) return SALES_CATALOG;
  if (url.startsWith("/dashboard/production")) return PRODUCTION_CATALOG;
  if (url.startsWith("/dashboard/inventory")) {
    if (code === DocumentType.GoodIssue) return INVENTORY_GOOD_ISSUE_CATALOG;
    if (code === DocumentType.InvTransferReq) return INVENTORY_TRANSFER_REQUEST_CATALOG;
    if (code === DocumentType.InvTransfer) return INVENTORY_TRANSFER_CATALOG;
    return null;
  }
  return null;
}
