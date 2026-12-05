"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { getDocumentsList } from "@/api+/sap/common/documentService";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  cardCode?: string;
  disabled?: boolean;
  onUpdate: (references: DocumentReference[]) => void;
}

function emptyRow(): DocumentReference {
  return { TransactType: 0 };
}

export function ReferenceInformationDialog({
  open,
  onOpenChange,
  references,
  referencedBy,
  cardCode,
  disabled,
  onUpdate,
}: ReferenceInformationDialogProps) {
  const { user } = useAuth();
  const [rows, setRows] = useState<DocumentReference[]>([]);
  const [onlySamePartner, setOnlySamePartner] = useState(false);
  const [options, setOptions] = useState<ReferenceableDocument[]>([]);
  const [pickerRow, setPickerRow] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setRows(references.length > 0 ? references.map((row) => ({ ...row })) : []);
    setOptions(referenceOptionsForUser(user?.allowedModules));
    setOnlySamePartner(false);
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
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Reference Information</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <ReferenceTabs
              rows={rows}
              referencedBy={referencedBy}
              options={options}
              disabled={disabled}
              onlySamePartner={onlySamePartner}
              onOnlySamePartner={setOnlySamePartner}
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
        cardCode={onlySamePartner ? cardCode : undefined}
        onOpenChange={(next) => {
          if (!next) setPickerRow(null);
        }}
        onChoose={(doc) => {
          if (pickerRow == null) return;
          updateRow(pickerRow, {
            RefDocEntry: doc.DocEntry ?? doc.AbsoluteEntry,
            RefDocNum: String(doc.DocNum ?? doc.DocumentNumber ?? ""),
            ExtDocNum: doc.NumAtCard || undefined,
            Date: String(doc.DocDate ?? doc.PostingDate ?? doc.StartDate ?? "").slice(0, 10),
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
  onlySamePartner,
  onOnlySamePartner,
  onChange,
  onBrowse,
  onAdd,
  onRemove,
}: {
  rows: DocumentReference[];
  referencedBy: DocumentReference[];
  options: ReferenceableDocument[];
  disabled?: boolean;
  onlySamePartner: boolean;
  onOnlySamePartner: (value: boolean) => void;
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
          <div className="border rounded-md overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Transact. Type</TableHead>
                  <TableHead>Doc. Number</TableHead>
                  <TableHead>Ext. Doc. Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-slate-500">No references</TableCell>
                  </TableRow>
                ) : rows.map((row, index) => (
                  <TableRow key={`${row.RefDocEntry ?? "new"}-${index}`}>
                    <TableCell>
                      <button type="button" className="text-xs text-slate-500" onClick={() => onRemove(index)} disabled={disabled}>{index + 1}</button>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={row.TransactType ? String(row.TransactType) : undefined}
                        onValueChange={(value) => onChange(index, { TransactType: Number(value), RefDocEntry: undefined, RefDocNum: undefined })}
                        disabled={disabled}
                      >
                        <SelectTrigger className="h-8 w-52"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          {options.map((option) => (
                            <SelectItem key={option.url} value={String(option.code)}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Input className="h-8 w-28" value={row.RefDocNum ?? ""} readOnly />
                        <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={() => onBrowse(index)} disabled={disabled}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell><Input className="h-8 w-36" value={row.ExtDocNum ?? ""} onChange={(event) => onChange(index, { ExtDocNum: event.target.value })} disabled={disabled} /></TableCell>
                    <TableCell className="text-sm">{row.Date || "—"}</TableCell>
                    <TableCell><Input className="h-8 w-40" value={row.Remarks ?? ""} onChange={(event) => onChange(index, { Remarks: event.target.value })} disabled={disabled} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={onlySamePartner} onCheckedChange={(checked) => onOnlySamePartner(checked === true)} disabled={disabled} />
              Only Reference Business Partner on Main Document
            </label>
            <Button type="button" size="sm" variant="outline" onClick={onAdd} disabled={disabled}>Add Row</Button>
          </div>
        </div>
      ) : (
        <div className="border rounded-md overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Transact. Type</TableHead>
                <TableHead>Ref. Document</TableHead>
                <TableHead>Reference Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Ref. Amount</TableHead>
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
          </Table>
        </div>
      )}
    </div>
  );
}

function DocumentListDialog({
  open,
  documentType,
  cardCode,
  onOpenChange,
  onChoose,
}: {
  open: boolean;
  documentType?: ReferenceableDocument;
  cardCode?: string;
  onOpenChange: (open: boolean) => void;
  onChoose: (doc: any) => void;
}) {
  const [find, setFind] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !documentType) return;
    setSelected(null);
    setLoading(true);
    const partner = documentType.hasBusinessPartner ? cardCode : undefined;
    getDocumentsList(documentType.resource, 0, 50, find, true, partner)
      .then((docs) => setRows(docs))
      .catch(() => {
        setRows([]);
        toast.error(`Could not load ${documentType.label}`);
      })
      .finally(() => setLoading(false));
  }, [open, documentType, cardCode, find]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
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
