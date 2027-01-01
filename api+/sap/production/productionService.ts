import { getSapErrorMessage } from "@/lib/errorHelper";
import apiClient from "@/lib/apiClient";
import { DocumentType } from "@/types/master/DocumentType";
import { withDefaultBPLId } from "@/lib/sap/helpers/documentPayloadHelper";
import { withDocumentReferences } from "@/stores/useReferencedDocuments";
import { pickLineUdfs } from "@/lib/sap/helpers/lineUdfHelper";
import { sanitizeItemCode } from "@/lib/sap/helpers/sanitizeItemCode";
import { clientSettings } from "@/lib/config/Client/clientSettings";

export const getBOMList = async (isMultiBom: boolean = false, search: string = "", skip: number = 0, top: number = 100): Promise<any[]> => {
  const res = await apiClient.get(`api/Production/GetBOMForProduction?isMultiBom=${isMultiBom}&search=${search}&skip=${skip}&top=${top}`);
  const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  return data?.value || (Array.isArray(data) ? data : []);
};

export interface ProductTreeLine {
  ItemCode: string;
  Quantity: number;
  Warehouse: string | null;
  Price: number;
  Currency: string;
  IssueMethod: string;
  InventoryUOM: string | null;
  Comment: string | null;
  ParentItem: string;
  PriceList: number | null;
  DistributionRule: string | null;
  Project: string | null;
  DistributionRule2: string | null;
  DistributionRule3: string | null;
  DistributionRule4: string | null;
  DistributionRule5: string | null;
  WipAccount: string | null;
  ItemType: string;
  LineText: string | null;
  AdditionalQuantity: number | null;
  StageID: number | null;
  ChildNum: number;
  VisualOrder: number;
  ItemName: string;
  [field: string]: unknown;
}

export interface ProductTree {
  TreeCode: string;
  TreeType: string;
  Quantity: number;
  DistributionRule: string | null;
  Project: string | null;
  DistributionRule2: string | null;
  DistributionRule3: string | null;
  DistributionRule4: string | null;
  DistributionRule5: string | null;
  PriceList: number;
  Warehouse: string | null;
  PlanAvgProdSize: number;
  HideBOMComponentsInPrintout: string;
  ProductDescription: string;
  AttachmentEntry: number | null;
  ProductTreeLines: ProductTreeLine[];
  ProductTreeStages: Record<string, unknown>[];
  [field: string]: unknown;
}

export const getProductTrees = async (): Promise<ProductTree[]> => {
  const response = await apiClient.get("api/Production/GetProductTrees");
  const data = typeof response.data === "string" ? JSON.parse(response.data) : response.data;
  const trees = Array.isArray(data) ? data : Array.isArray(data?.value) ? data.value : [];
  return trees as ProductTree[];
};

export const postProductTree = async (payload: ProductTree): Promise<ProductTree> => {
  const response = await apiClient.post("api/Production/ProductTrees", payload);
  const data = typeof response.data === "string" ? JSON.parse(response.data) : response.data;
  return data as ProductTree;
};

export const postProductionOrder = async (data: any): Promise<any> => {
  const res = await apiClient.post(`api/Production/Production`, withDocumentReferences(data));
  return res.data;
};

export const patchProductionOrder = async (docEntry: number, payload: any): Promise<any> => {
  const res = await apiClient.patch(`api/Production/Production/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const getReleasedProductionOrders = async (skip: number = 0, docType?: number): Promise<any[]> => {
  const url = `api/Production/GetReleasedProductionOrders?skip=${skip}${docType ? `&docType=${docType}` : ''}`;
  const res = await apiClient.get(url);
  const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  return data?.value || (Array.isArray(data) ? data : []);
};

export const getDisassembleProductionOrders = async (skip: number = 0, top: number = 20): Promise<any[]> => {
  const res = await apiClient.get(`api/Production/GetDisassembleProductionOrders?skip=${skip}&top=${top}`);
  const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  return data?.value || (Array.isArray(data) ? data : []);
};

export const postIssueForProduction = async (data: any): Promise<any> => {
  const res = await apiClient.post(`api/Production/IssueForProduction`, withDefaultBPLId(data));
  return res.data;
};

export const postReceiptFromProduction = async (data: any): Promise<any> => {
  const res = await apiClient.post(`api/Production/ReceiptForProduction`, withDefaultBPLId(data));
  return res.data;
};

export const patchIssueForProduction = async (docEntry: number, payload: any): Promise<any> => {
  const res = await apiClient.patch(`api/Production/IssueForProduction/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

export const patchReceiptFromProduction = async (docEntry: number, payload: any): Promise<any> => {
  const res = await apiClient.patch(`api/Production/ReceiptForProduction/${docEntry}`, withDocumentReferences(payload));
  return res.data;
};

// Close functions
export const closeProductionOrder = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Production/Production/${docEntry}/Close`);
  return res.data;
};

export const closeIssueForProduction = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Production/IssueForProduction/${docEntry}/Close`);
  return res.data;
};

export const closeReceiptForProduction = async (docEntry: number): Promise<any | null> => {
  const res = await apiClient.post(`api/Production/ReceiptForProduction/${docEntry}/Close`);
  return res.data;
};

const mapAttachment = (att: any) => {
  const sourcePath = att.SourcePath || "";
  const storedFileName = att.FileName || "";

  const BACKSLASH = String.fromCharCode(92);
  const lastSep = Math.max(sourcePath.lastIndexOf("/"), sourcePath.lastIndexOf(BACKSLASH));
  const fileInPath = lastSep > -1 ? sourcePath.substring(lastSep + 1) : "";
  const folderPath = lastSep > -1 ? sourcePath.substring(0, lastSep) : sourcePath;

  const fileWithExt = (fileInPath && fileInPath.includes(".")) ? fileInPath : storedFileName;

  const lastDot = fileWithExt.lastIndexOf(".");
  const baseName = lastDot > -1 ? fileWithExt.substring(0, lastDot) : fileWithExt;
  const ext = lastDot > -1 ? fileWithExt.substring(lastDot + 1) : "";

  return {
    FileName: baseName,
    FileExtension: ext,
    SourcePath: folderPath,
    FreeText: att.FreeText || "",
  };
};

const mapProductionOrderLine = (line: any, data: any, includeLineNumber = false) => {
  const linePayload: any = {
    ItemNo: sanitizeItemCode(line.ItemNo),
    BaseQuantity: line.BaseQuantity ?? 0,
    PlannedQuantity: line.PlannedQuantity ?? 0,
    IssuedQuantity: line.IssuedQuantity ?? 0,
    ProductionOrderIssueType: line.ProductionOrderIssueType || "im_Manual",
    Warehouse: line.Warehouse || data.Warehouse,
    ItemType: line.ItemType,
    // Confirmed live: ProductionOrderLine rejects "ProjectCode" ("Property
    // 'ProjectCode' of 'ProductionOrderLine' is invalid") — unlike Marketing
    // Document/Journal Entry lines, this entity's dimension field is named
    // "Project" (matches the DI API ProductionOrders.Lines.Project property).
    ...(line.Project && { Project: line.Project }),
    ...pickLineUdfs(line),
  };

  if (includeLineNumber && line.LineNumber !== undefined && line.LineNumber !== null) {
    linePayload.LineNumber = line.LineNumber;
  }

  return linePayload;
};

export const saveProductionDocument = async (docType: DocumentType, data: any, lines: any[], attachments: any[]): Promise<any> => {
  if (docType === DocumentType.ProductionOrder) {
    // SAP's ProductionOrders object has no BPL_IDAssignedToInvoice (or BPLID) property at
    // all — confirmed live ("Property '...' of 'ProductionOrder' is invalid" either way).
    // Its branch is implicit from the Warehouse selected, unlike Issue/Receipt for
    // Production below (InventoryGenExits/InventoryGenEntries), which do support it.
    const payload: any = {
      ...pickLineUdfs(data),
      ItemNo: data.ItemNo,
      Remarks: data.Remarks || data.Comments,
      ProductionOrderStatus: data.ProductionOrderStatus || "boposPlanned",
      ...(data.Project && { Project: data.Project }),
    };

    if (attachments.length > 0) {
      payload.Attachments2_Lines = attachments.map((att) => mapAttachment(att));
    }

    if (data.AbsoluteEntry && data.AbsoluteEntry > 0) {
      const postingDate = data.PostingDate || data.CreationDate || data.DocDate;
      if (postingDate) payload.PostingDate = postingDate;
      if (data.StartDate) payload.StartDate = data.StartDate;
      if (data.DueDate) payload.DueDate = data.DueDate;
      payload.ProductionOrderLines = lines.map(line => mapProductionOrderLine(line, data, true));
      return await patchProductionOrder(data.AbsoluteEntry, withDocumentReferences(payload));
    } else {
      payload.ItemNo = data.ItemNo;
      payload.PlannedQuantity = data.PlannedQuantity;
      payload.PostingDate = data.PostingDate || data.CreationDate || data.DocDate;
      payload.StartDate = data.StartDate;
      payload.DueDate = data.DueDate;
      payload.Warehouse = data.Warehouse;
      payload.Priority = data.Priority;
      payload.ProductionOrderType = data.ProductionOrderType || "bopotStandard";
      payload.PickRemarks = data.PickRmrk || "Created via Web Portal";
      payload.ProductionOrderLines = lines.map(line => mapProductionOrderLine(line, data));

      return await postProductionOrder({
        ...payload,
        ...(Number(data.Series) > 0 && { Series: Number(data.Series) }),
      });
    }
  } else if (docType === DocumentType.IssueForProduction || docType === DocumentType.ReceiptFromProduction) {
    const isUpdate = !!(data.DocEntry && data.DocEntry > 0);
    const payload: any = {
      ...pickLineUdfs(data),
      ...(data.DocDate && { DocDate: data.DocDate }),
      ...(data.TaxDate && { TaxDate: data.TaxDate }),
      ...(data.DocDueDate && { DocDueDate: data.DocDueDate }),
      Comments: data.Comments || data.Remarks,
      JournalMemo: data.JournalMemo,
      ...(clientSettings.branchEnabled && data.BPL_IDAssignedToInvoice !== undefined && {
        BPL_IDAssignedToInvoice: data.BPL_IDAssignedToInvoice,
      }),
      // Both document types post real stock movement on Add, so SAP locks line
      // Quantity afterward — resending it (even unchanged) fails the same way as
      // Delivery does ("Incorrect 'Qty (Inventory UoM)' in line ..."). Omit
      // DocumentLines entirely on update; only header remarks are safe to patch.
      ...(!isUpdate && {
        DocumentLines: lines.map(line => ({
          Quantity: line.PlannedQuantity,
          WarehouseCode: line.Warehouse,
          ItemCode: line.OrderNumber ? undefined : sanitizeItemCode(line.ItemNo || line.ItemCode),
          BaseType: line.OrderNumber ? 202 : undefined,
          BaseEntry: line.OrderNumber,
          BaseLine: (line.OrderNumber && line.LineNumber === -1) ? undefined : line.LineNumber,
          ...(line.Project && { ProjectCode: line.Project }),
          ...pickLineUdfs(line),
        })),
      }),
    };

    if (attachments.length > 0) {
      payload.Attachments2_Lines = attachments.map(att => mapAttachment(att));
    }

    if (data.DocEntry && data.DocEntry > 0) {
      if (docType === DocumentType.IssueForProduction) {
        return await patchIssueForProduction(data.DocEntry, withDocumentReferences(payload));
      } else {
        return await patchReceiptFromProduction(data.DocEntry, withDocumentReferences(payload));
      }
    } else {
      const payloadWithSeries = {
        ...payload,
        ...(Number(data.Series) > 0 && { Series: Number(data.Series) }),
      };
      if (docType === DocumentType.IssueForProduction) {
        return await postIssueForProduction(payloadWithSeries);
      } else {
        return await postReceiptFromProduction(payloadWithSeries);
      }
    }
  }
  throw new Error("Unsupported document type for production submission");
};

export const getIssueForProduction = async (docNum: number, byEntry = true): Promise<any> => {
  const res = await apiClient.get(`api/Production/IssueForProduction?docNum=${docNum}&byEntry=${byEntry}`);
  return res.data;
};

export const getReceiptFromProduction = async (docNum: number, byEntry = true): Promise<any> => {
  const res = await apiClient.get(`api/Production/ReceiptForProduction?docNum=${docNum}&byEntry=${byEntry}`);
  return res.data;
};

export const getProductionOrder = async (docNum: number, byEntry = true): Promise<any> => {
  const res = await apiClient.get(`api/Production/ProductionOrder?docNum=${docNum}&byEntry=${byEntry}`);
  return res.data;
};
