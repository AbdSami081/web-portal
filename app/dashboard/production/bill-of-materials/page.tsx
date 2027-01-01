"use client";

import React, { useEffect, useState } from "react";

import { Controller, useFieldArray, useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Eye, FolderOpen, List, Plus, Search, Trash, Trash2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { AppLabel } from "@/components/Custom/AppLabel";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GenericModal } from "@/modals/GenericModal";
import { ItemSelectorDialog } from "@/modals/ItemSelectorDialog";
import { WarehouseSelectorDialog } from "@/modals/WarehouseSelectorDialog";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import HeaderActions from "@/components/Custom/HeaderAction";
import { HeaderActionPortal } from "@/components/header-portal";
import { useAuth } from "@/context/authContext";
import { getAllFields } from "@/api+/sap/administration/administrationService";
import { getwarehouses } from "@/api+/sap/master-data/warehouses";
import { getItemsByCodes } from "@/api+/sap/master-data/items";
import { getBusinessPartnerProjects, type BusinessPartnerProject } from "@/api+/sap/BusinessPartner/BPService";
import { getProductTrees, postProductTree, type ProductTree } from "@/api+/sap/production/productionService";
import { getDistributionRulesCached, type DistributionRule as SapDistributionRule } from "@/api+/sap/master-data/distribution/distributionService";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { useActiveDimensions, useDimensionLabels } from "@/hooks/useActiveDimensions";
import { useUoMStore } from "@/stores/useUoMStore";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { findMenuItemByPath, resolveFieldAuthDocType } from "@/lib/menu-data";
import { ui } from "@/lib/ui/classes";
import { getUoMName } from "@/lib/sap/helpers/uomHelper";
import { applyDistributionFields, costingCodeField, cogsCostingCodeField, distributionFieldTitle } from "@/lib/sap/helpers/distributionHelper";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { isManualUom, resolveUoMFromCandidates } from "@/utils/inventoryUom";
import type { Item } from "@/types/sales/Item.type";
import type { Warehouse } from "@/types/warehouse/warehouse";



type BomLine = { [field: string]: string };

type BomForm = {
  ProductNo: string;
  BomNumber: string;
  ProductDescription: string;
  Quantity: string;
  BomType: string;
  ProductionStdCost: string;
  PlannedAverageProductionSize: string;
  Warehouse: string;
  PriceList: string;
  DistributionRule: string;
  Project: string;
  ProductPrice: string;
  PostingDate: string;
  Lines: BomLine[];
};

const PRICE_LISTS = [
  "Base Price",
  "Discount Purchase Price",
  "Distributor Sales Price",
  "Regular Purchase Price",
  "Regular Sales Price",
  "Small Account Sales Price",
  "Last Purchase Price",
  "Last Evaluated Price",
];

const TYPE_OPTIONS: Record<string, string> = {
  pit_Item: "Item",
  pit_Resource: "Resource",
  pit_Text: "Text",
  pit_RouteStage: "Route Stage",
};

const ISSUE_OPTIONS: Record<string, string> = {
  im_Manual: "Manual",
  im_Backflush: "Backflush",
};

const emptyLine = (): BomLine => ({
  Type: "", ItemNo: "", Description: "", Quantity: "", UoMName: "", Warehouse: "",
  IssueMethod: "im_Manual", PriceList: "Base Price", UnitPrice: "", ProductionStdCost: "",
  Comments: "", LineOfBusiness: "", Project: "", WIPAccount: "", RouteSequence: "",
});

const defaultValues: BomForm = {
  ProductNo: "",
  BomNumber: "(assigned on save)",
  ProductDescription: "",
  Quantity: "1",
  BomType: "iProduction",
  ProductionStdCost: "0.00",
  PlannedAverageProductionSize: "1.00",
  Warehouse: "",
  PriceList: "Base Price",
  DistributionRule: "",
  Project: "",
  ProductPrice: "",
  PostingDate: new Date().toISOString().slice(0, 10),
  Lines: [],
};

const money = (value: string | number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatAmount = (value: number) =>
  value.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const priceListName = (value: unknown): string => {
  const text = String(value ?? "");
  if (PRICE_LISTS.includes(text)) return text;
  return PRICE_LISTS[Number(text) - 1] || PRICE_LISTS[0];
};

const BOM_TYPES: Record<string, string> = {
  iAssemblyTree: "iAssembly",
  iSalesTree: "iSales",
  iProductionTree: "iProduction",
  iTemplateTree: "iTemplate",
};

const ruleKey = (dimension: number) => `DistributionRule${dimension === 1 ? "" : dimension}`;

const toRules = (codes: string[]) =>
  Object.fromEntries(
    codes.flatMap((code, i) => (code ? [[i + 1, { Code: code, Name: code }]] : []))
  );


function bomToForm(bom: any, activeDimensions: number[]) {
  const saved = bom.ServiceLayerPayload;

  // Local saved record: form ki shape mein pehle se hai
  if (saved && Array.isArray(bom.Lines)) {
    const values = Object.fromEntries(
      Object.entries(defaultValues).map(([key, fallback]) => [key, bom[key] ?? fallback])
    ) as unknown as BomForm;
    const rules = bom.DimensionRules ?? toRules([1, 2, 3, 4, 5].map((d) => saved[ruleKey(d)]));
    return { values, rules };
  }

  // SAP record
  let headerCodes = [1, 2, 3, 4, 5].map((d) => String(bom[ruleKey(d)] || ""));
  if (headerCodes.every((code) => !code) && typeof bom.DistributionRule === "string") {
    headerCodes = bom.DistributionRule.split(",").map((code: string) => code.trim());
  }

  const sourceLines: any[] = bom.Lines ?? bom.ProductTreeLines ?? bom.lines ?? [];

  const lines: BomLine[] = sourceLines.map((line) => {
    const lineRule = (d: number) => line[costingCodeField(d)] || line[ruleKey(d)] || "";
    return {
      ...emptyLine(),
      Type: line.Type || line.ItemType || "pit_Item",
      ItemNo: line.ItemNo || line.ItemCode || "",
      Description: line.Description || line.ItemName || "",
      Quantity: String(line.Quantity ?? ""),
      UoMName: line.UoMName || line.InventoryUOM || "",
      Warehouse: line.Warehouse || bom.Warehouse || "",
      IssueMethod: line.IssueMethod || "im_Manual",
      PriceList: priceListName(line.PriceList ?? bom.PriceList),
      UnitPrice: String(line.UnitPrice ?? line.Price ?? "0"),
      ProductionStdCost: String(line.ProductionStdCost ?? "0"),
      Comments: line.Comments || line.Comment || "",
      LineOfBusiness: line.LineOfBusiness || lineRule(1),
      Project: line.Project || "",
      WIPAccount: line.WIPAccount || line.WipAccount || "",
      RouteSequence: String(line.RouteSequence ?? line.StageID ?? ""),
      ...Object.fromEntries(activeDimensions.flatMap((d) => [
        [costingCodeField(d), String(lineRule(d))],
        [cogsCostingCodeField(d), String(line[cogsCostingCodeField(d)] || "")],
      ])),
    };
  });

  const values: BomForm = {
    ProductNo: bom.TreeCode || bom.ItemCode || bom.ItemNo || bom.ProductNo || "",
    ProductDescription: bom.ProductDescription || bom.ItemName || bom.Description || "",
    BomNumber: String(bom.DocNum || bom.BomNumber || defaultValues.BomNumber),
    BomType: BOM_TYPES[bom.TreeType] || bom.TreeType || bom.BomType || "iProduction",
    Quantity: String(bom.Quantity ?? 1),
    ProductionStdCost: String(bom.ProductionStdCost ?? "0.00"),
    PlannedAverageProductionSize: String(bom.PlanAvgProdSize ?? bom.PlannedAverageProductionSize ?? 1),
    Warehouse: bom.Warehouse || "",
    PriceList: priceListName(bom.PriceList),
    DistributionRule: headerCodes.filter(Boolean).join(", "),
    Project: bom.Project || "",
    ProductPrice: String(bom.ProductPrice ?? ""),
    PostingDate: String(bom.PostingDate ?? defaultValues.PostingDate),
    Lines: lines,
  };

  return { values, rules: toRules(headerCodes) };
}

/** Basic validation: error message ya null */
function validateBom(data: BomForm, lines: BomLine[]): string | null {
  const productNo = data.ProductNo.trim().toLocaleLowerCase();
  if (!productNo || !data.ProductDescription.trim()) return "Enter a product number and description.";
  if (money(data.Quantity) <= 0) return "Product quantity must be greater than zero.";
  if (!lines.length || lines.some((line) => money(line.Quantity) <= 0))
    return "Add at least one component and enter a positive quantity for each component.";
  const self = lines.findIndex((line) => line.ItemNo.trim().toLocaleLowerCase() === productNo);
  return self >= 0 ? `Component row ${self + 1} cannot use the BOM product itself.` : null;
}

/* ===================== SAP PAYLOAD & STORAGE ===================== */

type BomAttachment = { file: File; freeText: string; copyToTarget: boolean };
type CreatedBom = BomForm & { ItemCode: string; ItemName: string; DocNum: string; ServiceLayerPayload?: object; DimensionRules?: Record<number, SapDistributionRule> };

const STORAGE_KEY = "web-portal-created-boms";

const readCreatedBoms = (): CreatedBom[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? (parsed as CreatedBom[]) : [];
  } catch (error) {
    console.error("Could not read locally created BOMs", error);
    return [];
  }
};

const clean = (value: unknown) => String(value ?? "").trim().toLocaleLowerCase();
const nullableText = (value: unknown): string | null => String(value ?? "").trim() || null;

const priceListId = (value: unknown): number => {
  const id = Number(value);
  if (Number.isFinite(id) && id > 0) return id;
  return Math.max(PRICE_LISTS.indexOf(String(value || "")), 0) + 1;
};

const SERVICE_LAYER_TYPES: Record<string, string> = {
  iAssembly: "iAssemblyTree",
  iSales: "iSalesTree",
  iProduction: "iProductionTree",
  iTemplate: "iTemplateTree",
};

const buildPayload = (data: BomForm, lines: BomLine[], headerRules: Record<number, SapDistributionRule>) => {
  const headerRule = (d: number) => nullableText(headerRules[d]?.Code);

  return {
    TreeCode: data.ProductNo.trim(),
    TreeType: SERVICE_LAYER_TYPES[data.BomType] || data.BomType,
    Quantity: money(data.Quantity),
    DistributionRule: headerRule(1),
    Project: nullableText(data.Project),
    DistributionRule2: headerRule(2),
    DistributionRule3: headerRule(3),
    DistributionRule4: headerRule(4),
    DistributionRule5: headerRule(5),
    PriceList: priceListId(data.PriceList),
    Warehouse: nullableText(data.Warehouse),
    PlanAvgProdSize: money(data.PlannedAverageProductionSize),
    HideBOMComponentsInPrintout: "tNO" as const,
    ProductDescription: data.ProductDescription,
    AttachmentEntry: null,
    ProductTreeLines: lines.map((line, index) => {
      const fields: Record<string, unknown> = {};
      applyDistributionFields(line, fields);
      const rule = (d: number) => nullableText(fields[costingCodeField(d)] || (d === 1 ? line.LineOfBusiness : ""));

      return {
        ItemCode: line.ItemNo.trim(),
        Quantity: money(line.Quantity),
        Warehouse: nullableText(line.Warehouse || data.Warehouse),
        Price: money(line.UnitPrice),
        Currency: String(line.Currency ?? ""),
        IssueMethod: line.IssueMethod === "im_Backflush" ? "im_Backflush" : "im_Manual",
        InventoryUOM: nullableText(line.UoMName),
        Comment: String(line.Comments ?? ""),
        ParentItem: data.ProductNo.trim(),
        PriceList: priceListId(line.PriceList || data.PriceList),
        DistributionRule: rule(1),
        Project: nullableText(line.Project),
        DistributionRule2: rule(2),
        DistributionRule3: rule(3),
        DistributionRule4: rule(4),
        DistributionRule5: rule(5),
        WipAccount: nullableText(line.WIPAccount), 
        ItemType: line.Type || "pit_Item",
        LineText: nullableText(line.LineText),
        AdditionalQuantity: money(line.AdditionalQuantity || 0),
        StageID: nullableText(line.RouteSequence) === null ? null : money(line.RouteSequence),
        ChildNum: index,
        VisualOrder: index,
        ItemName: line.Description,
      };
    }),
    ProductTreeStages: [] as [],
  };
};

/* ===================== PAGE ===================== */

type Lookup = { dimension: number; row: number | null; field?: string };

export default function BillOfMaterialsPage() {
  const { user } = useAuth();
  const pathname = usePathname();
  const { allowedActions } = useDocumentRights(66);
  const activeDimensions = useActiveDimensions();
  const dimensionLabels = useDimensionLabels();
const { control, register, watch, setValue, reset, handleSubmit, formState: { isSubmitting, isDirty } } = useForm<BomForm>({ defaultValues });  const { fields, append, remove } = useFieldArray({ control, name: "Lines" });
const [loadedBomCode, setLoadedBomCode] = useState<string | null>(null);
  const uoms = useUoMStore((s) => s.uoms);
  const uomsLoaded = useUoMStore((s) => s.isLoaded);
  const loadUoMs = useUoMStore((s) => s.loadUoMs);
  const chartOfAccounts = useChartOfAccountsStore((s) => s.chartOfAccounts);
  const accountsLoading = useChartOfAccountsStore((s) => s.isLoading);
  const accountsHasMore = useChartOfAccountsStore((s) => s.hasMore);
  const loadAccounts = useChartOfAccountsStore((s) => s.loadChartOfAccounts);
  const loadMoreAccounts = useChartOfAccountsStore((s) => s.loadMoreChartOfAccounts);

  const [fieldAccess, setFieldAccess] = useState<string[] | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [projects, setProjects] = useState<BusinessPartnerProject[]>([]);
  const [attachments, setAttachments] = useState<BomAttachment[]>([]);
  const [selectedAttachment, setSelectedAttachment] = useState<number | null>(null);

  // modals
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [selectingRow, setSelectingRow] = useState<number | null>(null);
  const [warehousePickerOpen, setWarehousePickerOpen] = useState(false);
  const [warehousePickerRow, setWarehousePickerRow] = useState<number | null>(null);
  const [wipAccountRow, setWipAccountRow] = useState<number | null>(null);
  const [priceListPickerOpen, setPriceListPickerOpen] = useState(false);
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [projectPickerRow, setProjectPickerRow] = useState<number | null>(null);

  // distribution rules
  const [distributionDialogOpen, setDistributionDialogOpen] = useState(false);
  const [dimensionRules, setDimensionRules] = useState<Record<number, SapDistributionRule>>({});
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [lookupRules, setLookupRules] = useState<SapDistributionRule[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);

  // BOM search
  const [bomSearchCode, setBomSearchCode] = useState("");
  const [showBomList, setShowBomList] = useState(false);
  const [bomOptions, setBomOptions] = useState<any[]>([]);
  const [bomOptionsLoading, setBomOptionsLoading] = useState(false);
  const [createdBoms, setCreatedBoms] = useState<CreatedBom[]>([]);

  /* ---------- data loading ---------- */
  useEffect(() => {
    let cancelled = false;
    const loadFieldAccess = async () => {
      if (!user?.empId) return;
      const menuItem = findMenuItemByPath(pathname);
      if (!menuItem) return;
      const result = (await getAllFields(user.empId, resolveFieldAuthDocType(menuItem))) as Array<{ Enabled?: string; U_FieldName?: string; FieldName?: string }>;
      if (!cancelled) setFieldAccess(result.filter((f) => f.Enabled === "Y").map((f) => f.U_FieldName || f.FieldName || ""));
    };
    void loadFieldAccess();
    return () => { cancelled = true; };
  }, [pathname, user?.empId]);

  useEffect(() => {
    let cancelled = false;
    getwarehouses()
      .then((data) => { if (!cancelled) setWarehouses(data); })
      .catch((error: any) => { if (!cancelled) toast.error(error?.message || "Failed to load warehouses."); });
    getBusinessPartnerProjects()
      .then((data) => { if (!cancelled) setProjects(data); })
      .catch((error: any) => { if (!cancelled) toast.error(error?.message || "Failed to load projects."); });
    const records = readCreatedBoms();
    setCreatedBoms(records);
    setBomOptions(records);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!uomsLoaded) void loadUoMs();
  }, [loadUoMs, uomsLoaded]);

  /* ---------- derived values ---------- */
  const has = (field: string) => fieldAccess === null || fieldAccess.includes(field);
  const watchedLines = watch("Lines");
  const watchedBomType = watch("BomType");
  const totalAmount = watchedLines.reduce((sum, l) => sum + money(l.Quantity) * money(l.UnitPrice), 0);
  const totalProductionCost = watchedLines.reduce((sum, l) => sum + money(l.ProductionStdCost) * money(l.Quantity), 0);

  const distributionColumns = activeDimensions.flatMap((dimension) => [
    { dimension, field: costingCodeField(dimension), title: distributionFieldTitle(dimension, false, dimensionLabels[dimension]) },
    { dimension, field: cogsCostingCodeField(dimension), title: distributionFieldTitle(dimension, true, dimensionLabels[dimension]) },
  ]).filter(({ field }) => has(field));

  const mainColumns = [
    ["Type", "Type"], ["ItemNo", "Production No."], ["Description", "Description"], ["Quantity", "Quantity"],
    ["UoMName", "UoM Name"], ["Warehouse", "Warehouse"], ["IssueMethod", "Issue Method"], ["PriceList", "Price List"],
    ["UnitPrice", "Unit Price"], ["UnitPrice", "Total"], ["ProductionStdCost", "Production Std Cost"],
    ["ProductionStdCost", "Total Production Std Cost"], ["Comments", "Comments"], ["Project", "Project"],
  ].filter(([field]) => has(field)).map(([, title]) => title);

  const endColumns = [["WIPAccount", "WIP Account"], ["RouteSequence", "Route Sequence"]]
    .filter(([field]) => has(field)).map(([, title]) => title);

  const columnTitles = [...mainColumns, ...distributionColumns.map((c) => c.title), ...endColumns];
  const columnWidthByTitle: Record<string, number> = {
    Type: 100,
    "Production No.": 125,
    Description: 155,
    Quantity: 72,
    "UoM Name": 76,
    Warehouse: 88,
    "Issue Method": 105,
    "Price List": 125,
    "Unit Price": 82,
    Total: 64,
    "Production Std Cost": 120,
    "Total Production Std Cost": 135,
    Comments: 135,
    Project: 170,
    "WIP Account": 135,
    "Route Sequence": 90,
  };
  const tableColumnWidths = [
    44,
    64,
    ...columnTitles.map((title) => columnWidthByTitle[title] ?? 145),
  ];
  const tableWidth = Math.max(1500, tableColumnWidths.reduce((sum, width) => sum + width, 0));

  const projectLabel = (project: BusinessPartnerProject) => {
    const duplicate = projects.filter((p) => clean(p.Name) === clean(project.Name)).length > 1;
    return duplicate ? `${project.Name} (${project.Code})` : project.Name;
  };
  const projectOptions = projects.map((p): [string, string] => [p.Code, projectLabel(p)]);
  const priceListOptions = PRICE_LISTS.map((name, index) => ({
  PriceList: index + 1,
  PriceListName: name,
}));

  /* ---------- actions ---------- */
  const openLookup = async (target: Lookup) => {
    setLookup(target);
    setLookupRules([]);
    setLookupLoading(true);
    try {
      setLookupRules(await getDistributionRulesCached(target.dimension));
    } catch (error) {
      toast.error(getSapErrorMessage(error));
    } finally {
      setLookupLoading(false);
    }
  };

  const selectRule = (rule: SapDistributionRule) => {
    if (!lookup) return;
    if (lookup.row === null) {
      const next = { ...dimensionRules, [lookup.dimension]: rule };
      setDimensionRules(next);
      setValue("DistributionRule", Object.values(next).map((r) => r.Code).filter(Boolean).join(", "), { shouldDirty: true });
    } else {
      setValue(`Lines.${lookup.row}.${lookup.field!}`, rule.Code, { shouldDirty: true });
    }
    setLookup(null);
  };

  const openItemSelector = (row: number | null) => {
    setSelectingRow(row);
    setItemSelectorOpen(true);
  };

  const openWarehousePicker = (row: number | null) => {
    setWarehousePickerRow(row);
    setWarehousePickerOpen(true);
  };

  const openWipAccountLookup = (row: number) => {
    setWipAccountRow(row);
    if (chartOfAccounts.length === 0 && !accountsLoading) void loadAccounts();
  };

  const resetExtras = () => {
    setAttachments([]);
    setSelectedAttachment(null);
    setDimensionRules({});
    setLoadedBomCode(null);
    setBomSearchCode("");
  };

  const startNewDocument = () => {
    reset(defaultValues);
    resetExtras();
  };

  const chooseBom = (bom: any) => {
  const { values, rules } = bomToForm(bom, activeDimensions);

  reset(values);
  setDimensionRules(rules);
  setLoadedBomCode(values.ProductNo);

  setBomSearchCode(bom.ItemCode || values.ProductNo);
  setShowBomList(false);
};

  const loadBomOptions = async (search = "") => {
    setBomOptionsLoading(true);
    const query = search.trim().toLowerCase();
    const matches = (bom: any) => !query || String(bom.ItemCode).toLowerCase().includes(query) || String(bom.ItemName).toLowerCase().includes(query);
    const saved = [...readCreatedBoms(), ...createdBoms]
      .filter((bom, i, all) => all.findIndex((b) => b.ItemCode === bom.ItemCode) === i)
      .filter(matches);
    try {
      const remote = (await getProductTrees())
        .map((bom) => ({ ...bom, ItemCode: bom.TreeCode, ItemName: bom.ProductDescription }))
        .filter(matches);
      // local record ko remote ke upar merge karo
      const merged = remote.map((bom) => ({ ...bom, ...saved.find((s) => s.ItemCode === bom.ItemCode) }));
      const localOnly = saved.filter((s) => !remote.some((bom) => bom.ItemCode === s.ItemCode));
      setBomOptions([...merged, ...localOnly]);
    } catch (error: any) {
      toast.error(error?.message || "Failed to load BOMs.");
      setBomOptions(saved);
    } finally {
      setBomOptionsLoading(false);
    }
    setShowBomList(true);
  };

  const requestSave = async (data: BomForm) => {
    if (loadedBomCode && !isDirty) {
      startNewDocument();
      return;
    }

    const populated = data.Lines.filter((line) => line.ItemNo.trim());
    const validationError = validateBom(data, populated);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    // items SAP mein maujood hain?
    let items: Item[];
    try {
      items = await getItemsByCodes([...new Set([data.ProductNo, ...populated.map((l) => l.ItemNo)].map((c) => c.trim()))]);
    } catch (error) {
      toast.error(`Could not verify the parent and component items in SAP Item Master Data: ${getSapErrorMessage(error)}`);
      return;
    }
    const itemByCode = new Map(items.map((item) => [clean(item.ItemCode), item]));
    if (!itemByCode.has(clean(data.ProductNo))) {
      toast.error(`Parent item ${data.ProductNo.trim()} was not found in SAP Item Master Data. Select a valid parent item and try again.`);
      return;
    }
    const missing = populated.find((line) => !itemByCode.has(clean(line.ItemNo)));
    if (missing) {
      toast.error(`Component item ${missing.ItemNo.trim()} was not found in SAP Item Master Data. Select a valid component item and try again.`);
      return;
    }

    // warehouses valid hain?
    const usedWarehouses = [...new Set([data.Warehouse, ...populated.map((l) => l.Warehouse)].map((c) => c.trim()).filter(Boolean))];
    if (usedWarehouses.length) {
      let available = warehouses;
      try {
        if (!available.length) available = await getwarehouses();
      } catch (error) {
        toast.error(`Could not verify the selected component warehouses in SAP: ${getSapErrorMessage(error)}`);
        return;
      }
      const invalid = usedWarehouses.find((code) => !available.some((w) => clean(w.WhsCode) === clean(code)));
      if (invalid) {
        toast.error(`Warehouse ${invalid} is not present in the SAP warehouse list. Select a valid warehouse for the component rows and try again.`);
        return;
      }
    }

    const payloadLines = populated.map((line) => {
      const item = itemByCode.get(clean(line.ItemNo));
      return { ...line, Description: item?.ItemName || item?.ItemDescription || line.Description };
    });
    const payload = buildPayload(data, payloadLines, dimensionRules);

    try {
      console.log("BOM Service Layer POST payload:", payload);
      const created = await postProductTree(payload);
      const code = created?.TreeCode || payload.TreeCode;
      const docNum = String((created as ProductTree & { DocNum?: number | string })?.DocNum || `BOM-${Date.now().toString().slice(-6)}`);
      const newBom: CreatedBom = {
        ...data,
        Lines: populated,
        DimensionRules: dimensionRules,
        BomNumber: docNum,
        ProductNo: code,
        ItemCode: code,
        ItemName: created?.ProductDescription || data.ProductDescription.trim(),
        DocNum: docNum,
        ServiceLayerPayload: payload,
      };
      const updated = [newBom, ...createdBoms.filter((bom) => bom.ItemCode !== code)];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setCreatedBoms(updated);
      setValue("BomNumber", docNum, { shouldDirty: true });
      setBomSearchCode("");
      toast.success(`BOM ${code} saved successfully.`);
      await loadBomOptions();
      // naya BOM list mein sab se upar
      setBomOptions((options) => [...options.filter((b) => b.ItemCode === code), ...options.filter((b) => b.ItemCode !== code)]);
    } catch (error) {
      const message = getSapErrorMessage(error);
      if (/ODBC\s*-?2035|already exists/i.test(message)) {
        toast.error(`A BOM for product ${data.ProductNo.trim()} already exists. Select the existing BOM to load it.`);
      } else if (/already defined at a higher level in the product tree/i.test(message)) {
        toast.error("A component is already present higher in this BOM tree. Remove the circular or repeated parent component and try again.");
      } else {
        toast.error(message);
      }
    }
  };

  const handleBomSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (loadedBomCode && !isDirty) {
      event.preventDefault();
      startNewDocument();
      return;
    }

    void handleSubmit(requestSave)(event);
  };

  const handleItemSelected = (items: Item[]) => {
    const item = items[0];
    if (!item) return;
    const code = item.ItemCode || "";
    const name = item.ItemName || item.ItemDescription || "";
    const listId = Number(item.PriceList || item.Prices?.[0]?.PriceList || 0);
    const price = Array.isArray(item.Prices)
      ? item.Prices.find((p) => Number(p.PriceList) === listId) || item.Prices[0]
      : undefined;
    const listName = item.PriceListName || (price as { PriceListName?: string } | undefined)?.PriceListName || PRICE_LISTS[listId - 1] || (listId > 0 ? String(listId) : "");

    const uomCode = resolveUoMFromCandidates(
      uoms, item.UoM, item.UoMCode, item.InventoryUOM, item.InventoryUom, item.InvntryUom, item.InvntoryUOM,
      item.IUoM, item.SUoMEntry, item.UoMGroupEntry, item.BuyUnitMsr, item.SalUnitMsr, item.CntUnitMsr, item.UnitsOfMeasurment,
    );
    const apiName = item.MeasureUnit || item.InventoryUOM || item.InventoryUom || item.InvntryUom || item.InvntoryUOM || item.BuyUnitMsr || item.SalUnitMsr || item.CntUnitMsr;
    const notManual = (value: string) => (value.toLowerCase() === "manual" ? "" : value);
    const uomName = apiName || getUoMName(uomCode) || getUoMName(item.SUoMEntry) || notManual(uomCode) || notManual(String(item.UoM || "").trim()) || "kg";

    if (selectingRow === null) {
      setValue("ProductNo", code, { shouldDirty: true });
      setValue("ProductDescription", name, { shouldDirty: true });
    }

    const row = selectingRow ?? 0;
    if (row >= watch("Lines").length) append(emptyLine());
    const lineValues: Record<string, string> = {
      Type: "pit_Item",
      ItemNo: code,
      Description: name,
      Quantity: "1",
      IssueMethod: isManualUom(item.UoM, item.UgpEntry) ? "im_Manual" : "",
      Warehouse: item.DefaultWhse || warehouses[0]?.WhsCode || "",
      UoMName: String(uomName),
      PriceList: listName,
    };
    if (price?.PriceAmount !== undefined) lineValues.UnitPrice = String(price.PriceAmount);
    Object.entries(lineValues).forEach(([key, value]) => setValue(`Lines.${row}.${key}`, value, { shouldDirty: true }));

    setSelectingRow(null);
    setItemSelectorOpen(false);
  };

  /* ---------- UI ---------- */
  const cell = "border-r border-b border-slate-200 px-2 py-0 last:border-r-0";
  const footCell = "border-t border-r border-slate-200 px-2 py-2 text-right";
  const attachmentButton = "h-8 rounded-full bg-slate-500 text-white hover:bg-slate-600 disabled:bg-slate-500 disabled:opacity-80";

  return (
    <>
      <HeaderActionPortal>
        <HeaderActions DocEntry={0} objectCode={66} reset={reset} defaultValues={defaultValues} resetStore={resetExtras} allowedActions={allowedActions} />
      </HeaderActionPortal>

      <main className="w-full">
        <form onSubmit={handleBomSubmit} className={ui.page}>
          {/* Title bar + search */}
          <div className={`${ui.pageTitlebar} relative min-h-[96px] items-start border-b-0`}>
            <h1 className={ui.pageTitle}>Bill of Materials</h1>
            <div aria-hidden="true" className="absolute inset-x-0 top-[43px] border-t border-slate-300" />
            <div className="absolute bottom-2 right-6 flex items-center gap-2">
              <div className="flex w-[250px] items-center gap-2">
                <Input
    className="h-8 min-w-0 flex-1 bg-white text-xs"
    value={bomSearchCode}
    onChange={(e) => setBomSearchCode(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void loadBomOptions(bomSearchCode); } }}
    placeholder="Search By Code"
    aria-label="Search BOM by code"
  />
                <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="Search BOM by code" onClick={() => void loadBomOptions(bomSearchCode)}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
              <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Show BOM codes" onClick={() => (showBomList ? setShowBomList(false) : void loadBomOptions())}>
                <List className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex w-full flex-1 flex-col gap-4 p-6">
            {/* Header fields */}
            <section className="grid grid-cols-1 gap-x-6 gap-y-3 lg:grid-cols-3">
              <FieldRow label="BOM Type" visible={has("BomType")}>
                <Controller control={control} name="BomType" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                   <SelectTrigger className="h-8 w-full bg-white text-slate-700 border border-slate-200 hover:bg-white">
  <SelectValue />
</SelectTrigger>
                    <SelectContent>
                      <SelectItem value="iAssembly">Assembly</SelectItem>
                      <SelectItem value="iSales">Sales</SelectItem>
                      <SelectItem value="iProduction">Production</SelectItem>
                      <SelectItem value="iTemplate">Template</SelectItem>
                    </SelectContent>
                  </Select>
                )} />
              </FieldRow>
              <FieldRow label="Product No." visible={has("ProductNo")}>
                <div className="flex min-w-0 items-center gap-1.5">
                  <Input autoComplete="off" placeholder="Product code" {...register("ProductNo")} className="h-8 min-w-0 flex-1 bg-white" />
                  <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="Select product" onClick={() => openItemSelector(null)}>
                    <Search className="h-4 w-4" />
                  </Button>
                  
                  {has("Quantity") && <>
                    <AppLabel className="shrink-0">X Qty</AppLabel>
                    <Input type="number" min="0" step="any" {...register("Quantity")} className="h-8 w-16 shrink-0 bg-white text-right" />
                  </>}
                </div>
              </FieldRow>
              <FieldRow label="Warehouse" visible={has("Warehouse")}>
                <div className="flex min-w-0 items-center gap-2">
                  <Input value={watch("Warehouse")} readOnly className="h-8 min-w-0 bg-gray-100 text-gray-500" />
                  <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="Select warehouse" onClick={() => openWarehousePicker(null)}>
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </FieldRow>
              <FieldRow label="Product Description" visible={has("ProductDescription")}>
                <Input {...register("ProductDescription")} className="h-8 w-full bg-white" />
              </FieldRow>
              <FieldRow label="Production Std Cost" visible={has("ProductionStdCost")}>
                <Input type="number" step="any" {...register("ProductionStdCost")} className="h-8 w-full bg-white text-right" />
              </FieldRow>
              <FieldRow label="Price List" visible={has("PriceList")}>
                  <PickerButton
                  text={watch("PriceList") || "Select price list"}
                  ariaLabel="Select price list"
                  onClick={() => setPriceListPickerOpen(true)}
                  />
              </FieldRow>
              <FieldRow label="Planned Average Production Size" visible={has("PlannedAverageProductionSize")}>
                <Input type="number" min="0" step="any" {...register("PlannedAverageProductionSize")} className="h-8 w-full bg-white text-right" />
              </FieldRow>
              <FieldRow label="Distr. Rule" visible={has("DistributionRule")}>
                <PickerButton text={watch("DistributionRule") || "Select rule"} ariaLabel="Select distribution rule" onClick={() => setDistributionDialogOpen(true)} />
              </FieldRow>
              <FieldRow label="Project" visible={has("Project")}>
  <PickerButton
    text={
      projects.find((p) => p.Code === watch("Project"))
        ? projectLabel(
            projects.find((p) => p.Code === watch("Project"))!
          )
        : "Select project"
    }
    ariaLabel="Select project"
    onClick={() => setProjectPickerOpen(true)}
  />
</FieldRow>
            </section>

            <Tabs defaultValue="contents" className="w-full">
              <TabsList className={ui.tabList}>
                <TabsTrigger value="contents" className={ui.tab}>Content</TabsTrigger>
                <TabsTrigger value="attachments" className={ui.tab}>Attachments</TabsTrigger>
              </TabsList>

              {/* Content table */}
             <TabsContent value="contents" className="mt-0 overflow-hidden rounded-lg border border-slate-300 bg-canvas p-4 pt-8">
  <div className="relative overflow-visible">
    <Button
  type="button"
  size="icon"
  onClick={() => {
    append(emptyLine());
  }}
  className={`${ui.addButton} absolute -top-6 left-2 z-20`}
>
  <Plus className="h-5 w-5 stroke-[2.5px]" />
</Button>
    <div className="resizable-table w-full max-w-full min-w-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm [&_td]:border-r [&_td]:border-b [&_td]:border-gray-200 [&_td]:h-6 [&_td]:py-0 [&_td]:leading-tight [&>[data-slot=table-container]]:max-h-[420px] [&>[data-slot=table-container]]:overflow-auto">
      <Table className="table-fixed border-separate border-spacing-0 bg-white text-xs text-slate-700" style={{ width: `${tableWidth}px` }}>
        <colgroup>
          {tableColumnWidths.map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
        <TableHeader className="sticky top-0 z-10 text-left">
          <TableRow>
            {["#", "Actions", ...columnTitles].map((title, i) => (
           <TableHead
  key={`${title}-${i}`}
           className={`${ui.tableHead} whitespace-normal border-r border-b border-brand-line px-2 py-0.5 text-[11.5px] leading-tight last:border-r-0 normal-case`}
>
  {title}
</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.length === 0 && (
            <TableRow><TableCell colSpan={2 + columnTitles.length} className="h-8 border-b border-slate-100 px-2 text-xs text-slate-500">No items added yet.</TableCell></TableRow>
          )}
          {fields.map((row, index) => {
            const line = watchedLines[index] || emptyLine();
            return (
              <TableRow key={row.id} className="border-b border-slate-100 bg-white transition-colors hover:bg-slate-50/70">
                <TableCell className="border-r border-slate-100 px-2 py-0 text-center text-slate-500">{index + 1}</TableCell>
                <TableCell className="w-[50px] border-r border-slate-100">
                  <Button type="button" variant="ghost" className="h-6 w-6 p-0" onClick={() => remove(index)} aria-label={`Remove component ${index + 1}`}>
                    <Trash className="h-5 w-5 text-red-500" />
                  </Button>
                </TableCell>
                {has("Type") && <Controller control={control} name={`Lines.${index}.Type`} render={({ field: f }) => (
                  <SelectCell value={f.value || "none"} onChange={(v) => f.onChange(v === "none" ? "" : v)}
                  options={[["none", "\u00a0"], ...Object.entries(TYPE_OPTIONS)]} className="min-w-0" />
                )} />}
                {has("ItemNo") && <TableCell className={cell}>
                  <div className="flex min-w-0 items-center gap-1">
                    <Input {...register(`Lines.${index}.ItemNo`)} className="h-6 min-w-0 flex-1 text-xs" />
                    <Button type="button" variant="outline" size="icon" className="h-6 w-6 shrink-0 bg-white" aria-label={`Search production item for row ${index + 1}`} onClick={() => openItemSelector(index)}>
                      <Search className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>}
                {has("Description") && <TableCell className={cell}>
                  <Input {...register(`Lines.${index}.Description`)} className="h-6 min-w-0 text-xs" />
                </TableCell>}
                {has("Quantity") && <InputCell type="number" input={register(`Lines.${index}.Quantity`)} />}
                {has("UoMName") && <InputCell input={register(`Lines.${index}.UoMName`)} />}
                {has("Warehouse") && <TableCell className={cell}>
                  <div className="flex items-center gap-1">
                    <Input value={line.Warehouse || ""} readOnly disabled className="h-6 w-full bg-gray-100 text-xs text-gray-500" />
                    <FieldLookupButton
                      hasValue={Boolean(line.Warehouse)}
                      onSearch={() => openWarehousePicker(index)}
                      onClear={() => setValue(`Lines.${index}.Warehouse`, "", { shouldDirty: true })}
                      className="h-6 w-6 shrink-0"
                    />
                  </div>
                </TableCell>}
                {has("IssueMethod") && <Controller control={control} name={`Lines.${index}.IssueMethod`} render={({ field: f }) => (
                  <SelectCell value={f.value || "im_Manual"} onChange={f.onChange}
                    options={Object.entries(ISSUE_OPTIONS)} className="min-w-0" />
                )} />}
                {has("PriceList") && <Controller control={control} name={`Lines.${index}.PriceList`} render={({ field: f }) => (
                  <SelectCell value={f.value || "Base Price"} onChange={f.onChange}
                    options={[...new Set([...PRICE_LISTS, f.value || "Base Price"])].map((p): [string, string] => [p, p])}
                    className="min-w-0" />
                )} />}
                {has("UnitPrice") && <InputCell type="number" input={register(`Lines.${index}.UnitPrice`)} />}
                {has("UnitPrice") && <TableCell className="border-r border-slate-100 px-2 py-1 text-right">{formatAmount(money(line.Quantity) * money(line.UnitPrice))}</TableCell>}
                {has("ProductionStdCost") && <InputCell type="number" input={register(`Lines.${index}.ProductionStdCost`)} />}
                {has("ProductionStdCost") && <TableCell className={cell}>
                  <Input value={(money(line.Quantity) * money(line.ProductionStdCost)).toFixed(2)} readOnly disabled className="ml-auto h-6 w-28 bg-gray-100 text-right text-xs" />
                </TableCell>}
                {has("Comments") && <InputCell input={register(`Lines.${index}.Comments`)} />}
                  {has("Project") && (
  <TableCell className={cell}>
    <div className="flex min-w-0 items-center gap-1">
      <Input
        value={
          projects.find((p) => p.Code === line.Project)
            ? projectLabel(projects.find((p) => p.Code === line.Project)!)
            : line.Project || ""
        }
        readOnly
        placeholder="Select project"
        className="h-6 min-w-0 flex-1 bg-gray-100 text-xs"
      />

      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-6 w-6 shrink-0"
        aria-label={`Select project for row ${index + 1}`}
        onClick={() => {
          setProjectPickerRow(index);
          setProjectPickerOpen(true);
        }}
      >
        <Search className="h-3.5 w-3.5" />
      </Button>
    </div>
  </TableCell>
)}
                 
                {distributionColumns.map(({ field, dimension }) => (
                  <TableCell key={field} className="w-[145px] border-r border-slate-100 px-1 py-1">
                    <div className="flex min-w-0 items-center gap-1">
                      <Input value={line[field] || ""} readOnly className="h-6 min-w-0 flex-1 bg-gray-100 text-xs" />
                      {line[field] && (
                        <Button type="button" variant="outline" size="icon" className="h-6 w-6 shrink-0" aria-label={`Clear ${field} for row ${index + 1}`} onClick={() => setValue(`Lines.${index}.${field}`, "", { shouldDirty: true })}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button type="button" variant="outline" size="icon" className="h-6 w-6 shrink-0" aria-label={`Search ${field} for row ${index + 1}`} onClick={() => void openLookup({ dimension, row: index, field })}>
                        <Search className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                ))}
                {has("WIPAccount") && <TableCell className={cell}>
                  <div className="flex min-w-0 items-center gap-1">
                    <Input value={line.WIPAccount || ""} readOnly className="h-6 min-w-0 flex-1 bg-gray-100 text-xs" />
                    <Button type="button" variant="outline" size="icon" className="h-6 w-6 shrink-0" aria-label={`Select WIP account for row ${index + 1}`} onClick={() => openWipAccountLookup(index)}>
                      <Search className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>}
                {has("RouteSequence") && <InputCell type="number" input={register(`Lines.${index}.RouteSequence`)} />}
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter className="bg-slate-50 font-medium text-slate-700">
          <TableRow>
            <TableCell colSpan={2} className={footCell}>Totals</TableCell>
            {columnTitles.map((title, i) => (
              <TableCell key={`${title}-${i}`} className={footCell}>
                {title === "Total" ? formatAmount(totalAmount) : title === "Total Production Std Cost" ? formatAmount(totalProductionCost) : ""}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  </div>
</TabsContent>
              {/* Attachments */}
              <TabsContent value="attachments" className="mt-0 rounded-lg border border-slate-300 bg-canvas p-4">
                <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
                  <div className="[&>[data-slot=table-container]]:max-h-[420px] [&>[data-slot=table-container]]:overflow-auto">
                    <Table className="w-full min-w-[800px] border-collapse text-xs">
                      <TableHeader>
                        <TableRow>{["#", "Target Path", "File Name", "Attachment Date", "Free Text", "Copy to Target"].map((h) => <TableHead key={h} className={`${ui.tableHead} border-r border-white/80 uppercase last:border-r-0`}>{h}</TableHead>)}</TableRow>
                      </TableHeader>
                      <TableBody>
                        {attachments.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="h-40 p-0">
                              <Empty className="p-4">
                                <EmptyHeader>
                                  <EmptyMedia variant="icon"><FolderOpen /></EmptyMedia>
                                  <EmptyTitle className="text-sm">No attachments found</EmptyTitle>
                                  <EmptyDescription className="text-xs">Click Browse to add files.</EmptyDescription>
                                </EmptyHeader>
                              </Empty>
                            </TableCell>
                          </TableRow>
                        ) : attachments.map((attachment, index) => {
                          const update = (patch: Partial<BomAttachment>) =>
                            setAttachments((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
                          return (
                            <TableRow key={`${attachment.file.name}-${index}`} onClick={() => setSelectedAttachment(index)} className={`cursor-pointer hover:bg-zinc-50 ${selectedAttachment === index ? "bg-sky-50" : ""}`}>
                              <TableCell className="border-r px-3 py-1.5">{index + 1}</TableCell>
                              <TableCell className="border-r px-3 py-1.5">{attachment.file.webkitRelativePath || ""}</TableCell>
                              <TableCell className="border-r px-3 py-1.5">{attachment.file.name}</TableCell>
                              <TableCell className="border-r px-3 py-1.5">{new Date(attachment.file.lastModified).toLocaleDateString()}</TableCell>
                              <TableCell className="border-r px-1 py-1"><Input value={attachment.freeText} onChange={(e) => update({ freeText: e.target.value })} className="h-7 border-0 bg-transparent" /></TableCell>
                              <TableCell className="px-3 py-1.5 text-center"><Checkbox checked={attachment.copyToTarget} onCheckedChange={(checked) => update({ copyToTarget: checked === true })} aria-label={`Copy ${attachment.file.name} to target`} /></TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex justify-end gap-2 border-t px-3 py-2">
                    <Label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full bg-slate-900 px-3 text-xs font-normal text-white hover:bg-slate-800">
                      <FolderOpen className="h-3.5 w-3.5" />Browse
                      <input type="file" multiple className="hidden" onChange={(e) => {
                        const files = Array.from(e.target.files || []).map((file) => ({ file, freeText: "", copyToTarget: false }));
                        setAttachments((current) => [...current, ...files]);
                        if (files.length) setSelectedAttachment(attachments.length);
                        e.target.value = "";
                      }} />
                    </Label>
                    <Button type="button" size="sm" className={attachmentButton} disabled={selectedAttachment === null} onClick={() => {
                      if (selectedAttachment === null) return;
                      const url = URL.createObjectURL(attachments[selectedAttachment].file);
                      window.open(url, "_blank", "noopener,noreferrer");
                      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
                    }}><Eye className="mr-1.5 h-3.5 w-3.5" />Display</Button>
                    <Button type="button" size="sm" className={attachmentButton} disabled={selectedAttachment === null} onClick={() => {
                      setAttachments((current) => current.filter((_, i) => i !== selectedAttachment));
                      setSelectedAttachment(null);
                    }}><Trash2 className="mr-1.5 h-3.5 w-3.5" />Delete</Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          <div className={ui.actionBar}>
            <div className="flex items-center gap-2">
             <Button
  size="sm"
  className={ui.btnAccent}
  disabled={isSubmitting}
  type="button"
  onClick={(event) => {
    event.preventDefault();
    if (loadedBomCode && !isDirty) {
      startNewDocument();
      return;
    }
    void handleSubmit(requestSave)();
  }}
>
  {isSubmitting ? (
    <Spinner />
  ) : loadedBomCode ? (
    isDirty ? "Update" : "OK"
  ) : (
    "Add"
  )}
</Button>
              <Button type="button" className={ui.btnAccent} variant="outline" size="sm" onClick={() => { reset(defaultValues); resetExtras(); }}>Cancel</Button>
            </div>
            {has("ProductPrice") && <div className="flex items-center gap-2 text-xs text-zinc-600">
              <Label htmlFor="bom-product-price" className="text-xs font-normal">Product Price</Label>
              <Input id="bom-product-price" type="number" step="any" {...register("ProductPrice")} className="h-6 w-28 bg-white text-right text-xs" />
            </div>}
          </div>

          {/* ---------- Modals ---------- */}
          <ItemSelectorDialog
            key={`bom-item-picker-${selectingRow === null ? "parent" : "component"}-${watchedBomType}`}
            open={itemSelectorOpen}
            onClose={() => setItemSelectorOpen(false)}
            multiple={false}
            type="item"
            itemUsage={watchedBomType === "iSales" ? "sales" : "inventory"}
            onSelectItems={handleItemSelected}
          />

          <WarehouseSelectorDialog
            open={warehousePickerOpen}
            onClose={() => { setWarehousePickerOpen(false); setWarehousePickerRow(null); }}
            onSelect={(warehouse: Warehouse) => {
              setValue(warehousePickerRow === null ? "Warehouse" : `Lines.${warehousePickerRow}.Warehouse`, warehouse.WhsCode, { shouldDirty: true });
            }}
          />

          <GenericModal
            title="Select Bill of Materials"
            open={showBomList}
            onClose={() => setShowBomList(false)}
            data={bomOptions}
            columns={[{ key: "ItemCode", label: "Product No." }, { key: "ItemName", label: "Product Name" }]}
            getSelectValue={(bom) => bom}
            isLoading={bomOptionsLoading}
            onRetry={() => void loadBomOptions(bomSearchCode)}
            onSelect={chooseBom}
          />

          <GenericModal
  title="Select Price List"
  open={priceListPickerOpen}
  onClose={() => setPriceListPickerOpen(false)}
  data={priceListOptions}
  columns={[
    { key: "PriceList", label: "Price List ID" },
    { key: "PriceListName", label: "Price List Name" },
  ]}
  getSelectValue={(item) => item}
  isLoading={false}
  onSelect={(item) => {
    setValue("PriceList", item.PriceListName, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setPriceListPickerOpen(false);
  }}
/>

<GenericModal
  title="Select Project"
  open={projectPickerOpen}
  onClose={() => {
    setProjectPickerOpen(false);
    setProjectPickerRow(null);
  }}
  data={projects}
  columns={[
    { key: "Code", label: "Project Code" },
    { key: "Name", label: "Project Name" },
  ]}
  getSelectValue={(project: BusinessPartnerProject) => project}
  isLoading={false}
  onSelect={(project: BusinessPartnerProject) => {
    if (projectPickerRow === null) {
      setValue("Project", project.Code, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      setValue(
        `Lines.${projectPickerRow}.Project`,
        project.Code,
        {
          shouldDirty: true,
          shouldValidate: true,
        }
      );
    }

    setProjectPickerOpen(false);
    setProjectPickerRow(null);
  }}
/>
          <Dialog open={distributionDialogOpen} onOpenChange={setDistributionDialogOpen}>
            <DialogContent className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden p-6 pt-4 sm:max-w-6xl">
              <DialogHeader className="shrink-0"><DialogTitle>Select Distr. Rule</DialogTitle></DialogHeader>
              <div className="mt-3 min-h-0 flex-1 overflow-hidden rounded-md border bg-white [&>[data-slot=table-container]]:h-full [&>[data-slot=table-container]]:overflow-auto">
                <Table className="w-full min-w-[620px] border-collapse text-sm">
                  <TableHeader>
                    <TableRow>
                      <TableHead className={`${ui.tableHead} w-10`}>#</TableHead>
                      <TableHead className={`${ui.tableHead} w-44 border-r border-white/80`}>Dimensions</TableHead>
                      <TableHead className={`${ui.tableHead} w-44 border-r border-white/80`}>Distr. Rule Code</TableHead>
                      <TableHead className={ui.tableHead}>Distr. Rule Name</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeDimensions.map((dimension, index) => (
                      <TableRow key={dimension} className="hover:bg-zinc-50">
                        <TableCell className="border-b px-3 py-2.5 text-xs text-zinc-500">{index + 1}</TableCell>
                        <TableCell className="border-b px-4 py-2.5 text-xs text-zinc-700">{dimensionLabels[dimension] || distributionFieldTitle(dimension, false)}</TableCell>
                        <TableCell className="border p-0">
                          <Button type="button" variant="ghost" className="h-9 w-full justify-between rounded-none px-3 text-xs font-normal text-zinc-700" onClick={() => void openLookup({ dimension, row: null })}>
  <span className="truncate">{dimensionRules[dimension]?.Code || ""}</span>
  <Search className="h-4 w-4 shrink-0 text-zinc-500" />
</Button>
                        </TableCell>
                        <TableCell className="border-b px-4 py-2.5 text-xs text-zinc-700">{dimensionRules[dimension]?.Name || ""}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <DialogFooter className="mt-4 shrink-0 justify-end gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setDistributionDialogOpen(false)}>Cancel</Button>
                <Button type="button" size="sm" onClick={() => setDistributionDialogOpen(false)}>Choose Selected</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <GenericModal
            title="Select Distribution Rule"
            open={lookup !== null}
            onClose={() => setLookup(null)}
            data={lookupRules}
            columns={[{ key: "Code", label: "Distribution Rule Code" }, { key: "Name", label: "Distribution Rule Name" }]}
            getSelectValue={(rule: SapDistributionRule) => rule}
            isLoading={lookupLoading}
            onSelect={selectRule}
          />

          <GenericModal
            title="Select WIP Account"
            open={wipAccountRow !== null}
            onClose={() => setWipAccountRow(null)}
            data={chartOfAccounts}
            columns={[{ key: "Code", label: "Account Code" }, { key: "Name", label: "Account Name" }]}
            getSelectValue={(account: { Code: string; Name: string }) => account}
            isLoading={accountsLoading}
            hasMore={accountsHasMore}
            onLoadMore={() => void loadMoreAccounts()}
            onRetry={() => void loadAccounts()}
            onSelect={(account: { Code: string; Name: string }) => {
              if (wipAccountRow !== null) setValue(`Lines.${wipAccountRow}.WIPAccount`, account.Code, { shouldDirty: true });
              setWipAccountRow(null);
            }}
          />
        </form>
      </main>
    </>
  );
}

/* ===================== SMALL COMPONENTS ===================== */

function FieldRow({ label, children, visible }: { label: string; children: React.ReactNode; visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="grid items-center gap-2" style={{ gridTemplateColumns: "105px 1fr" }}>
      <AppLabel>{label}</AppLabel>
      {children}
    </div>
  );
}

function PickerButton({ text, ariaLabel, onClick }: { text: string; ariaLabel: string; onClick: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button type="button" variant="outline" className="h-8 min-w-0 flex-1 justify-start bg-white px-2 font-normal" onClick={onClick}>
        <span className="truncate">{text}</span>
      </Button>
      <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label={ariaLabel} onClick={onClick}>
        <Search className="h-4 w-4" />
      </Button>
    </div>
  );
}


function InputCell({ input, type = "text" }: {
  input: UseFormRegisterReturn;
  type?: "text" | "number";
}) {
  return (
    <TableCell className="border-r border-slate-100 px-1 py-1">
      <Input type={type} step="any" {...input} className={`h-6 w-full min-w-0 text-xs ${type === "number" ? "text-right" : ""}`} />
    </TableCell>
  );
}

function SelectCell({ value, onChange, options, placeholder, className = "" }: {
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
  placeholder?: string;
  className?: string;
}) {
  const selectedLabel = options.find(([key]) => key === value)?.[1];

  return (
    <TableCell className="border-r border-slate-100 px-1 py-1">
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger title={selectedLabel} className={`h-6 w-full gap-1 px-1.5 text-xs [&_svg:not([class*='size-'])]:size-3 ${className}`}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>
          {options.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </TableCell>
  );
}
