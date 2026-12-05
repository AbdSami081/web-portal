"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { getDocumentsList } from "@/api+/sap/common/documentService";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/authContext";
import {
  getReferencableDocumentLabel,
  referenceOptionsForUser,
  ReferenceableDocument,
} from "@/lib/config/referencedDocuments";
import { DocumentReference } from "@/types/documentReference.type";

interface ReferenceInformationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  references: DocumentReference[];
  referencedBy: DocumentReference[];
  disabled?: boolean;
  onUpdate: (references: DocumentReference[]) => void;
}

function emptyRow(): DocumentReference {
  return { TransactType: 0 };
}

function documentDate(doc: Record<string, unknown>): string | undefined {
  const raw = doc.DocDate ?? doc.PostingDate ?? doc.StartDate ?? doc.TaxDate;
  if (raw == null || raw === "") return undefined;
  const value = String(raw).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

const REFERENCE_TABLE_HEIGHT = "h-[24rem]";

function ReferenceTableScroll({ children }: { children: ReactNode }) {
  return (
    <div className={`${REFERENCE_TABLE_HEIGHT} overflow-auto rounded-md border`}>
      <table className="w-full min-w-[760px] table-fixed text-sm">
        {children}
      </table>
    </div>
  );
}

export function ReferenceInformationDialog({
  open,
  onOpenChange,
  references,
  referencedBy,
  disabled,
  onUpdate,
}: ReferenceInformationDialogProps) {
  const { user } = useAuth();
  const [rows, setRows] = useState<DocumentReference[]>([]);
  const [options, setOptions] = useState<ReferenceableDocument[]>([]);
  const [pickerRow, setPickerRow] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setRows(references.length > 0 ? references.map((row) => ({ ...row })) : []);
    setOptions(referenceOptionsForUser(user?.allowedModules));
    setPickerRow(null);
  }, [open, references, user?.allowedModules]);

  const pickerType = pickerRow == null ? undefined : options.find((option) => option.code === rows[pickerRow]?.TransactType);

  const updateRow = (index: number, patch: Partial<DocumentReference>) => {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  };

  const commit = () => {
    const next = rows.filter((row) => row.TransactType && row.RefDocEntry);
    onUpdate(next);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex w-[min(72rem,calc(100%-2rem))] flex-col gap-3 overflow-hidden sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Reference Information</DialogTitle>
          </DialogHeader>
          <div className="min-w-0">
            <ReferenceTabs
              rows={rows}
              referencedBy={referencedBy}
              options={options}
              disabled={disabled}
              onChange={updateRow}
              onBrowse={(index) => {
                if (!rows[index]?.TransactType) {
                  toast.error("Select a transaction type first.");
                  return;
                }
                setPickerRow(index);
              }}
              onAdd={() => setRows((current) => [...current, emptyRow()])}
              onRemove={(index) => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="button" onClick={commit} disabled={disabled}>Update</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DocumentListDialog
        open={pickerRow != null}
        documentType={pickerType}
        onOpenChange={(next) => {
          if (!next) setPickerRow(null);
        }}
        onChoose={(doc) => {
          if (pickerRow == null) return;
          updateRow(pickerRow, {
            RefDocEntry: doc.DocEntry ?? doc.AbsoluteEntry,
            RefDocNum: String(doc.DocNum ?? doc.DocumentNumber ?? ""),
            ExtDocNum: String(doc.NumAtCard ?? doc.Reference1 ?? "").trim() || undefined,
            Date: documentDate(doc),
          });
          setPickerRow(null);
        }}
      />
    </>
  );
}

function ReferenceTabs({
  rows,
  referencedBy,
  options,
  disabled,
  onChange,
  onBrowse,
  onAdd,
  onRemove,
}: {
  rows: DocumentReference[];
  referencedBy: DocumentReference[];
  options: ReferenceableDocument[];
  disabled?: boolean;
  onChange: (index: number, patch: Partial<DocumentReference>) => void;
  onBrowse: (index: number) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  const [tab, setTab] = useState<"to" | "by">("to");

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button type="button" size="sm" variant={tab === "to" ? "default" : "outline"} onClick={() => setTab("to")}>Document Referenced To</Button>
        <Button type="button" size="sm" variant={tab === "by" ? "default" : "outline"} onClick={() => setTab("by")}>Document Referenced By</Button>
      </div>
      {tab === "to" ? (
        <div className="space-y-3">
          <ReferenceTableScroll>
              <TableHeader className="sticky top-0 z-10 bg-slate-50 [&_th]:bg-slate-50">
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead className="w-[22%]">Transact. Type</TableHead>
                  <TableHead className="w-[16%]">Doc. Number</TableHead>
                  <TableHead className="w-[16%]">Ext. Doc. Number</TableHead>
                  <TableHead className="w-[14%]">Date</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-slate-500">No references</TableCell>
                  </TableRow>
                ) : rows.map((row, index) => {
                  const documentSelected = Boolean(row.RefDocEntry);
                  return (
                  <TableRow key={`${row.RefDocEntry ?? "new"}-${index}`}>
                    <TableCell className="text-xs text-slate-500">{index + 1}</TableCell>
                    <TableCell>
                      <Select
                        value={row.TransactType ? String(row.TransactType) : undefined}
                        onValueChange={(value) => onChange(index, {
                          TransactType: Number(value),
                          RefDocEntry: undefined,
                          RefDocNum: undefined,
                          ExtDocNum: undefined,
                          Date: undefined,
                        })}
                        disabled={disabled}
                      >
                        <SelectTrigger className="h-8 w-full min-w-0"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          {options.map((option) => (
                            <SelectItem key={option.url} value={String(option.code)}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Input className="h-8 min-w-0 flex-1" value={row.RefDocNum ?? ""} readOnly />
                        <Button type="button" size="icon" variant="outline" className="h-8 w-8 shrink-0" onClick={() => onBrowse(index)} disabled={disabled}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input className="h-8 w-full min-w-0 bg-slate-100 text-slate-600 disabled:opacity-100" value={row.ExtDocNum ?? ""} disabled readOnly />
                    </TableCell>
                    <TableCell>
                      <Input className="h-8 w-full min-w-0 bg-slate-100 text-slate-600 disabled:opacity-100" value={documentSelected ? (row.Date ?? "") : ""} disabled readOnly />
                    </TableCell>
                    <TableCell>
                      <Input className="h-8 w-full min-w-0" value={row.Remarks ?? ""} onChange={(event) => onChange(index, { Remarks: event.target.value })} disabled={disabled} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-red-600" onClick={() => onRemove(index)} disabled={disabled} aria-label="Remove row">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
          </ReferenceTableScroll>
          <div className="flex h-8 justify-end">
            <Button type="button" size="sm" variant="outline" onClick={onAdd} disabled={disabled}>Add Row</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
        <ReferenceTableScroll>
            <TableHeader className="sticky top-0 z-10 bg-slate-50 [&_th]:bg-slate-50">
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="w-12">#</TableHead>
                <TableHead className="w-[18%]">Transact. Type</TableHead>
                <TableHead className="w-[14%]">Ref. Document</TableHead>
                <TableHead className="w-[16%]">Reference Type</TableHead>
                <TableHead className="w-[14%]">Date</TableHead>
                <TableHead className="w-[14%]">Ref. Amount</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {referencedBy.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-slate-500">No documents reference this one</TableCell></TableRow>
              ) : referencedBy.map((row, index) => (
                <TableRow key={`${row.TransactType}-${row.RefDocEntry}-${index}`}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell>{row.DocumentTitle || getReferencableDocumentLabel(row.TransactType)}</TableCell>
                  <TableCell>{row.RefDocNum || row.RefDocEntry}</TableCell>
                  <TableCell>{row.RefType === "E" ? "External Document" : "System Document"}</TableCell>
                  <TableCell>{row.Date || "—"}</TableCell>
                  <TableCell>{row.RefAmount ?? "—"}</TableCell>
                  <TableCell>{row.Remarks || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
        </ReferenceTableScroll>
        <div className="h-8" />
        </div>
      )}
    </div>
  );
}

function listSelect(documentType: ReferenceableDocument): string {
  switch (documentType.resource) {
    case "ProductionOrders":
      return "AbsoluteEntry,DocumentNumber,PostingDate,StartDate";
    case "InventoryGenExits":
      return "DocEntry,DocNum,DocDate";
    case "InventoryTransferRequests":
    case "StockTransfers":
      return "DocEntry,DocNum,DocDate,CardCode,CardName";
    default:
      return "DocEntry,DocNum,DocDate,CardCode,CardName,NumAtCard";
  }
}

function DocumentListDialog({
  open,
  documentType,
  onOpenChange,
  onChoose,
}: {
  open: boolean;
  documentType?: ReferenceableDocument;
  onOpenChange: (open: boolean) => void;
  onChoose: (doc: any) => void;
}) {
  const [find, setFind] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !documentType) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSelected(null);
      setLoading(true);
      getDocumentsList(documentType.resource, 0, 20, find, true, undefined, listSelect(documentType))
        .then((docs) => {
          if (!cancelled) setRows(Array.isArray(docs) ? docs : []);
        })
        .catch((error) => {
          if (cancelled) return;
          setRows([]);
          const message = error?.response?.data?.error;
          toast.error(message ? `${message}` : `Could not load ${documentType.label}`);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, find ? 300 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, documentType, find]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(48rem,calc(100%-2rem))] sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>List of {documentType?.label ?? "Documents"}</DialogTitle>
        </DialogHeader>
        <Input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find" />
        <div className="border rounded-md max-h-80 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Customer/Vendor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={3} className="text-center">Loading...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={3} className="text-center text-slate-500">No documents</TableCell></TableRow>
              ) : rows.map((doc, index) => {
                const active = selected === doc;
                return (
                  <TableRow key={doc.DocEntry ?? doc.AbsoluteEntry ?? index} className={active ? "bg-blue-50" : ""} onClick={() => setSelected(doc)}>
                    <TableCell>{doc.DocNum ?? doc.DocumentNumber}</TableCell>
                    <TableCell>{String(doc.DocDate ?? doc.PostingDate ?? "").slice(0, 10)}</TableCell>
                    <TableCell>{doc.CardName || doc.CardCode || "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={!selected} onClick={() => selected && onChoose(selected)}>Choose</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
