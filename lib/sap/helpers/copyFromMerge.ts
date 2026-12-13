import { DocumentType } from "@/types/master/DocumentType";
import { openLinesForCopyFrom } from "./copyFromQuantity";
import { sapObjectType } from "@/lib/config/referencedDocuments";

export interface CopyFromSource {
  doc: any;
  docType: DocumentType;
}

export interface MergedCopyFromLine extends Record<string, any> {
  BaseType: number;
  BaseEntry: number;
  BaseLine: number;
  _mergeKey: string;
  _sourceDocEntry: number;
  _sourceDocNum: number | string;
  _sourceDocDate: string;
  _sourceDocRequiredDate: string | null;
  _sourceDocComments: string | null;
  _sourceDocUserSign: number | null;
}

export interface MergeConflictField {
  label: string;
  getValue: (doc: any) => string | number | null | undefined;
}

export interface MergeResult {
  lines: MergedCopyFromLine[];
  error: string | null;
  headerDoc: any | null;
}

export function mergeLinesFromSourceDocuments(
  sources: CopyFromSource[],
  isServiceMode: boolean,
  conflictFields: MergeConflictField[] = []
): MergeResult {
  if (sources.length === 0) {
    return { lines: [], error: null, headerDoc: null };
  }

  for (const field of conflictFields) {
    const values = new Set(
      sources.map((s) => {
        const value = field.getValue(s.doc);
        return value === undefined || value === null ? "" : String(value);
      })
    );
    if (values.size > 1) {
      return {
        lines: [],
        error: `Selected documents have different ${field.label} - they must all match to copy from together.`,
        headerDoc: null,
      };
    }
  }

  const lines: MergedCopyFromLine[] = [];

  for (const { doc, docType } of sources) {
    const openLines = openLinesForCopyFrom(doc.DocumentLines, isServiceMode);
    const baseType = Number(sapObjectType(docType));

    for (const line of openLines) {
      lines.push({
        ...line,
        BaseType: baseType,
        BaseEntry: doc.DocEntry,
        BaseLine: line.LineNum,
        _mergeKey: `${doc.DocEntry}-${line.LineNum}`,
        _sourceDocEntry: doc.DocEntry,
        _sourceDocNum: doc.DocNum,
        _sourceDocDate: doc.DocDate,
        // SAP Service Layer misspells this header field "RequriedDate" (not
        // "RequiredDate") on marketing documents.
        _sourceDocRequiredDate: doc.RequriedDate ?? doc.RequiredDate ?? doc.DocDueDate ?? null,
        _sourceDocComments: doc.Comments ?? null,
        _sourceDocUserSign: doc.UserSign ?? null,
      });
    }
  }

  return { lines, error: null, headerDoc: sources[0].doc };
}
