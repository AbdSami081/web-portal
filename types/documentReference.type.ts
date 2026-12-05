export interface DocumentReference {
  TransactType: number;
  RefDocEntry?: number;
  RefDocNum?: string;
  ExtDocNum?: string;
  RefType?: string;
  Remarks?: string;
  LineNum?: number;
  Date?: string;
  RefAmount?: number;
  DocumentTitle?: string;
  DocumentUrl?: string;
}

export interface DocumentReferenceRow {
  key: string;
  transactType: number | string;
  refDocEntry?: number;
  refDocNum?: string;
  extDocNum?: string;
  refType?: string;
  remarks?: string;
  date?: string;
  refAmount?: number;
}

export interface ReferencedDocumentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBPCode?: string;
  currentDocType?: number;
  onSelect?: (data: DocumentReference) => void;
  mode: "add" | "edit";
  initialData?: DocumentReference;
}
