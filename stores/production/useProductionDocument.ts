import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { BaseProductionDocument, PRDDocumentLine } from "@/types/production/PRDDoc.type";
import { DocumentType } from "@/types/master/DocumentType";
import { resolveUoMFromCandidates } from "@/utils/inventoryUom";
import { useMasterDataStore } from "@/stores/sales/useMasterDataStore";
import { fetchItemsByCodes } from "@/lib/sap/helpers/itemCacheHelper";
import { pickLineUdfs } from "@/lib/sap/helpers/lineUdfHelper";
import { todayLocal } from "@/lib/date/todayLocal";

interface IFPRDDocumentStore {
  docType: DocumentType;
  customer: BusinessPartner | null;
  lines: PRDDocumentLine[];
  warehouses: any[];
  selectedBOM: any | null;
  branch: number | null;
  DocNum: number;
  ProductionOrderStatus: string;
  initialStatus: string;
  attachments: {
    LineNum: number;
    SourcePath: string;
    FileName: string;
    AttachmentDate: string;
    FreeText: string;
    CopyToTarget: boolean;
    File?: File;
  }[];
  udfs: Record<string, any>;
  loadedDraftData: any | null;
  fieldAccess: string[];
  seriesError: string | null;
  setSeriesError: (error: string | null) => void;
  setLoadedDraftData: (data: any) => void;
  setFieldAccess: (fields: string[]) => void;
  addAttachment: (file: File) => void;
  removeAttachment: (lineNum: number) => void;
  updateAttachment: (lineNum: number, updated: Partial<IFPRDDocumentStore["attachments"][0]>) => void;

  setWarehouses: (warehouses: any[]) => void;
  setBranch: (branch: number | null) => void;

  setCustomer: (customer: BusinessPartner) => void;
  setDocType: (docType: DocumentType) => void;
  addLine: (line: PRDDocumentLine) => void;
  addLines: (lines: PRDDocumentLine[]) => void;
  removeLine: (index: number) => void;
  loadFromDocument: (doc: any, type?: number, isCopy?: boolean) => void;
  updateLine: (index: number, updated: Partial<PRDDocumentLine>) => void;
  copyFieldToLinesBelow: (fromIndex: number, field: keyof PRDDocumentLine, value: unknown) => void;
  loadFromBOM: (bom: any, plannedQty: number) => void;
  reset: (docType?: DocumentType) => void;
  recalculateFromHeader: (headerPlannedQty: number) => void;
  setAllLinesProject: (project: string) => void;
}

export const useIFPRDDocument = create<IFPRDDocumentStore>()(
  devtools((set, get) => ({
    docType: DocumentType.IssueForProduction,
    customer: null,
    lines: [],
    warehouses: [],
    selectedBOM: null,
    branch: null,
    DocNum: 0,
    ProductionOrderStatus: "boposPlanned",
    initialStatus: "boposPlanned",
    attachments: [],
    udfs: {},
    loadedDraftData: null,
    fieldAccess: [],
    seriesError: null,

    setLoadedDraftData: (data) => set({ loadedDraftData: data }),
    setFieldAccess: (fields) => set({ fieldAccess: fields }),
    setSeriesError: (error) => set({ seriesError: error }),
    setWarehouses: (warehouses) => set({ warehouses }),
    setBranch: (branch) => set({ branch }),
    setCustomer: (customer) => set({ customer }),

    setDocType: (docType) => set({ docType }),

    addLine: (line) => {
      set((s) => ({ lines: [...s.lines, line] }), false, "addLine");
    },

    addLines: (newLines) => {
      set((s) => ({ lines: [...s.lines, ...newLines] }), false, "addLines");
    },

    removeLine: (index) => {
      set((state) => ({
        lines: state.lines.filter((_, idx) => idx !== index),
      }));
    },
    updateLine: (index, updated) => {
      set((state) => ({
        lines: state.lines.map((line, idx) =>
          idx === index ? { ...line, ...updated } : line
        ),
      }));
    },
    copyFieldToLinesBelow: (fromIndex, field, value) => {
      set((state) => ({
        lines: state.lines.map((line, idx) =>
          idx > fromIndex ? { ...line, [field]: value } : line
        ),
      }));
    },

    addAttachment: (file: File) => {
      const { attachments } = get();
      const newLineNum = attachments.length > 0 ? Math.max(...attachments.map(a => a.LineNum)) + 1 : 1;

      const newAttachment = {
        LineNum: newLineNum,
        SourcePath: process.env.NEXT_PUBLIC_ATTACHMENT_SOURCE_PATH || "",
        FileName: file.name,
        AttachmentDate: todayLocal(),
        FreeText: "",
        CopyToTarget: false,
        File: file
      };
      set({ attachments: [...attachments, newAttachment] });
    },

    removeAttachment: (lineNum: number) => {
      set((s) => ({
        attachments: s.attachments.filter((a) => a.LineNum !== lineNum)
      }));
    },

    updateAttachment: (lineNum, updated) => {
      set((s) => ({
        attachments: s.attachments.map((a) => a.LineNum === lineNum ? { ...a, ...updated } : a)
      }));
    },
    loadFromDocument: (doc: any, type?: number, isCopy?: boolean) => {
      const currentDocType = type || get().docType;
      const uoms = useMasterDataStore.getState().uoms || [];
      
      let mappedLines = [];
      const isSourceProductionOrder = !!(doc.ProductionOrderLines || doc.AbsoluteEntry);

      if (currentDocType === DocumentType.ReceiptFromProduction && isSourceProductionOrder && !doc.DocumentLines) {
        mappedLines = [{
          ItemNo: doc.ItemNo || doc.ItemCode || "",
          ItemName: doc.ProductDescription || doc.ItemName || "",
          // ProductionOrders/ProductionOrderLines use "Project" (not "ProjectCode" —
          // confirmed live); DocumentLines (Issue/Receipt) use "ProjectCode" instead.
          Project: doc.Project || doc.ProjectCode || "",
          PlannedQuantity: (doc.PlannedQuantity || 0) - (doc.CompletedQuantity || 0),
          Warehouse: doc.Warehouse || doc.WarehouseCode || "",
          ItemType: "pit_Item",
          BaseQuantity: 1,
          BOMHeaderQty: 1,
          BaseRatio: 1,
          IssuedQuantity: 0,
          OnHand: 0,
          UoMCode: resolveUoMFromCandidates(uoms, doc.UoMCode, doc.UoMGroupEntry),
          MeasureUnit: doc.MeasureUnit || "",
          ProductionOrderIssueType: "im_Manual",
          OrderNumber: doc.AbsoluteEntry || doc.DocEntry,
          LineNumber: -1,
        }];
      } else {
        const linesData = doc.ProductionOrderLines || doc.DocumentLines || [];
        mappedLines = linesData.map((line: any) => {
          return {
            ...pickLineUdfs(line),
            ItemNo: line.ItemNo || line.ItemCode,
            ItemName: line.ItemName || line.ItemDescription,
            // ProductionOrderLines uses "Project"; DocumentLines (Issue/Receipt) uses "ProjectCode".
            Project: line.Project || line.ProjectCode || "",
            PlannedQuantity: line.PlannedQuantity || line.Quantity,
            Warehouse: line.Warehouse || line.WarehouseCode,
            ItemType: line.ItemType,
            BaseQuantity: line.BaseQuantity,
            BOMHeaderQty: doc.PlannedQuantity || 1,
            BaseRatio: line.BaseRatio !== undefined
              ? line.BaseRatio
              : (doc.PlannedQuantity
                ? ((line.BaseQuantity ?? line.PlannedQuantity) / doc.PlannedQuantity)
                : 0),
            IssuedQuantity: line.IssuedQuantity,
            OnHand: line.OnHand,
            UoMCode: resolveUoMFromCandidates(uoms, line.UoMCode, line.UoMGroupEntry, line.UoM),
            MeasureUnit: line.MeasureUnit || "",
            ProductionOrderIssueType: line.ProductionOrderIssueType,
            OrderNumber: line.BaseEntry || (isSourceProductionOrder ? (doc.AbsoluteEntry || doc.DocEntry) : undefined),
            LineNumber: (currentDocType === type && !isCopy) ? line.LineNum : (line.BaseLine ?? line.LineNum),
          };
        });
      }

      let rawAttachments: any[] = [];
      
      if (doc.Attachments_Lines && Array.isArray(doc.Attachments_Lines.Attachments2_Lines)) {
        rawAttachments = doc.Attachments_Lines.Attachments2_Lines;
      } else if (Array.isArray(doc.Attachments2_Lines)) {
        rawAttachments = doc.Attachments2_Lines;
      } else if (Array.isArray(doc.Attachments_Lines)) {
        rawAttachments = doc.Attachments_Lines;
      } else if (doc.Attachments && Array.isArray(doc.Attachments.Attachments2_Lines)) {
        rawAttachments = doc.Attachments.Attachments2_Lines;
      } else {
        for (const key in doc) {
          const lowerKey = key.toLowerCase();
          if (lowerKey.includes("attachment") && Array.isArray(doc[key])) {
            rawAttachments = doc[key];
            break;
          } else if (lowerKey.includes("attachment") && typeof doc[key] === 'object' && doc[key] !== null) {
            for (const subKey in doc[key]) {
              if (subKey.toLowerCase().includes("line") && Array.isArray(doc[key][subKey])) {
                rawAttachments = doc[key][subKey];
                break;
              }
            }
            if (rawAttachments.length > 0) break;
          }
        }
      }

      const attachments = rawAttachments.map((att: any, idx: number) => {
        const fileName = att.FileName || "";
        const fileExt = att.FileExtension || "";
        let finalName = fileName;
        if (fileExt && !fileName.toLowerCase().endsWith(`.${fileExt.toLowerCase()}`)) {
          finalName = `${fileName}.${fileExt}`;
        }

        return {
          LineNum: att.LineNum !== undefined ? att.LineNum : (idx + 1),
          SourcePath: att.SourcePath || att.TargetPath || "",
          FileName: finalName || "Unknown File",
          AttachmentDate: att.AttachmentDate ? att.AttachmentDate.split("T")[0] : todayLocal(),
          FreeText: att.FreeText || "",
          CopyToTarget: att.CopyToTarget === "tYES" || att.CopyToTargetDoc === "tYES",
        };
      });

      const udfValues: Record<string, any> = {};
      Object.keys(doc).forEach(key => {
        if (key.startsWith("U_")) {
          udfValues[key] = doc[key];
        }
      });

      set({
        lines: mappedLines,
        docType: currentDocType,
        attachments: isCopy ? [] : attachments,
        DocNum: isCopy ? 0 : (doc.DocNum || doc.DocumentNumber || doc.DocNumber || 0),
        ProductionOrderStatus: doc.ProductionOrderStatus || "boposPlanned",
        initialStatus: doc.ProductionOrderStatus || "boposPlanned",
        branch: isCopy ? null : (doc.BPL_IDAssignedToInvoice ?? doc.BPLId ?? null),
        udfs: udfValues,
      });
    },
    loadFromBOM: async (bom: any, plannedQty: number = 0) => {
      set({ selectedBOM: bom });

      const parentQty = Number(bom.Quantity || 1);
      const uoms = useMasterDataStore.getState().uoms || [];
      const bomLines = bom.ProductTreeLines || [];
      const itemCodes = bomLines.map((line: any) => line.ComponentCode || line.ItemCode).filter(Boolean);
      const itemsByCode = await fetchItemsByCodes(itemCodes);

      const mappedLines = bomLines.map((line: any) => {
        const lineQty = Number(line.Quantity || 0);
        const baseRatio = lineQty / parentQty;
        const itemCode = line.ComponentCode || line.ItemCode;
        const matchedItem = itemsByCode.get(itemCode);
        const itemUomCode = matchedItem?.UoM || "";

        return {
          ItemNo: itemCode,
          ItemName:
            line.ComponentName ||
            line.ItemName ||
            "",
          BaseQuantity: lineQty,
          BaseRatio: baseRatio,
          BOMHeaderQty: parentQty,
          PlannedQuantity:
            baseRatio * Number(plannedQty || 0),
          IssuedQuantity: 0,
          Warehouse: line.Warehouse || "",
          UoMCode:
            itemUomCode ||
            resolveUoMFromCandidates(
              uoms,
              line.UoMCode,
              line.UoMGroupEntry,
              line.UoM,
              line.InventoryUOM
            ),
          ProductionOrderIssueType:
            line.IssueMethod === "im_Backflush"
              ? "im_Backflush"
              : "im_Manual",
          ItemType:
            line.ItemType || "pit_Item",
        };
      });

      set({
        lines: mappedLines,
      });
    },
    reset: (docType?: DocumentType) =>
      set((state) => ({
        customer: null,
        lines: [],
        docType: docType ?? state.docType,
        DocNum: 0,
        ProductionOrderStatus: "boposPlanned",
        initialStatus: "boposPlanned",
        branch: null,
        attachments: [],
        udfs: {},
        loadedDraftData: null,
        seriesError: null,
      })),
    recalculateFromHeader: (headerPlannedQty: number) => {
      set((state) => ({
        lines: state.lines.map((line) => ({
          ...line,
          PlannedQuantity: Number(line.BaseRatio || 0) * Number(headerPlannedQty || 0),
        })),
      }));
    },
    setAllLinesProject: (project: string) => {
      set((state) => ({
        lines: state.lines.map((line) => ({ ...line, Project: project })),
      }));
    },
  }))
);
