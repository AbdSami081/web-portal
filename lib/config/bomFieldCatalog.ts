import type { FieldCatalogEntry } from "@/types/fieldCatalog.type";
import { DISTRIBUTION_LINE_FIELDS } from "@/lib/sap/helpers/distributionHelper";

export const BOM_HEADER_FIELDS: FieldCatalogEntry[] = [
  { key: "BomNumber", title: "BOM Number" },
  { key: "ProductNo", title: "Product No." },
  { key: "ProductDescription", title: "Product Description" },
  { key: "Quantity", title: "Product Quantity" },
  { key: "BomType", title: "BOM Type" },
  { key: "ProductionStdCost", title: "Production Std Cost" },
  { key: "PlannedAverageProductionSize", title: "Planned Average Production Size" },
  { key: "PostingDate", title: "Posting Date" },
  { key: "Warehouse", title: "Warehouse" },
  { key: "PriceList", title: "Price List" },
  { key: "DistributionRule", title: "Distribution Rule" },
  { key: "Project", title: "Project" },
  { key: "ProductPrice", title: "Product Price" },
];

export const BOM_LINE_FIELDS: FieldCatalogEntry[] = [
  { key: "Type", title: "Component Type" },
  { key: "ItemNo", title: "Component No." },
  { key: "Description", title: "Component Description" },
  { key: "Quantity", title: "Component Quantity" },
  { key: "UoMName", title: "UoM Name" },
  { key: "Warehouse", title: "Component Warehouse" },
  { key: "IssueMethod", title: "Issue Method" },
  { key: "PriceList", title: "Component Price List" },
  { key: "UnitPrice", title: "Unit Price" },
  { key: "ProductionStdCost", title: "Component Production Std Cost" },
  { key: "Comments", title: "Component Comments" },
  { key: "Project", title: "Component Project" },
  { key: "WIPAccount", title: "WIP Account" },
  { key: "RouteSequence", title: "Route Sequence" },
  ...DISTRIBUTION_LINE_FIELDS,
];
