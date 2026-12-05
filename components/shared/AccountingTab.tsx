"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, Edit2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { DocumentReference } from "@/types/documentReference.type";
import { REFERENCEABLE_DOCUMENTS, getReferencableDocumentLabel } from "@/lib/config/referencedDocuments";
import { ReferencedDocumentPicker } from "./ReferencedDocumentPicker";

interface AccountingTabProps {
  documentReferences: DocumentReference[];
  documentReferencedBy: DocumentReference[];
  currentBPCode?: string;
  currentDocType?: number;
  onAddReference: (ref: DocumentReference) => void;
  onUpdateReference: (index: number, ref: DocumentReference) => void;
  onRemoveReference: (index: number) => void;
  isTableDisabled: boolean;
  allowedDocTypes?: number[];
}

export function AccountingTab({
  documentReferences = [],
  documentReferencedBy = [],
  currentBPCode,
  currentDocType,
  onAddReference,
  onUpdateReference,
  onRemoveReference,
  isTableDisabled,
  allowedDocTypes = [],
}: AccountingTabProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [onlyReferenceBP, setOnlyReferenceBP] = useState(false);

  const getFilteredDocTypes = () => {
    if (!allowedDocTypes || allowedDocTypes.length === 0) {
      return REFERENCEABLE_DOCUMENTS;
    }
    return REFERENCEABLE_DOCUMENTS.filter((d) => allowedDocTypes.includes(d.code as any));
  };

  const handleAddReference = (ref: DocumentReference) => {
    onAddReference(ref);
    setShowPicker(false);
  };

  const handleEditReference = (index: number) => {
    setEditingIndex(index);
    setShowPicker(true);
  };

  const handleRemoveReference = (index: number) => {
    if (isTableDisabled) {
      toast.error("Cannot modify a closed/locked document.");
      return;
    }
    onRemoveReference(index);
    setSelectedIndex(null);
  };

  return (
    <Tabs defaultValue="referenced-to" className="w-full">
      <TabsList className="grid w-[320px] grid-cols-2 mb-4 bg-neutral-900 p-1 rounded-lg h-9 border border-neutral-800">
        <TabsTrigger value="referenced-to" className="text-xs">
          Document Referenced To
        </TabsTrigger>
        <TabsTrigger value="referenced-by" className="text-xs">
          Document Referenced By
        </TabsTrigger>
      </TabsList>

      <TabsContent value="referenced-to" className="overflow-hidden mt-0">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="onlyBP"
                checked={onlyReferenceBP}
                onCheckedChange={(checked) => setOnlyReferenceBP(!!checked)}
                disabled={isTableDisabled}
              />
              <label htmlFor="onlyBP" className="text-sm text-slate-600 cursor-pointer">
                Only Reference Business Partner on Main Document
              </label>
            </div>
            <Button
              onClick={() => {
                setEditingIndex(null);
                setShowPicker(true);
              }}
              disabled={isTableDisabled}
              size="sm"
              className="gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Reference
            </Button>
          </div>

          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>Transact. Type</TableHead>
                  <TableHead>Doc. Number</TableHead>
                  <TableHead>Ext. Doc. Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead className="w-20 text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documentReferences.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-4 text-slate-500">
                      No references added yet
                    </TableCell>
                  </TableRow>
                ) : (
                  documentReferences.map((ref, idx) => (
                    <TableRow
                      key={idx}
                      className={selectedIndex === idx ? "bg-blue-50" : ""}
                      onClick={() => setSelectedIndex(idx)}
                    >
                      <TableCell className="text-center text-xs">{idx + 1}</TableCell>
                      <TableCell className="text-sm">
                        {getReferencableDocumentLabel(ref.TransactType)}
                      </TableCell>
                      <TableCell className="text-sm">{ref.RefDocNum || ref.RefDocEntry}</TableCell>
                      <TableCell className="text-sm">{ref.ExtDocNum || "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{ref.Date || "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{ref.Remarks || "—"}</TableCell>
                      <TableCell className="text-center space-x-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditReference(idx);
                          }}
                          disabled={isTableDisabled}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveReference(idx);
                          }}
                          disabled={isTableDisabled}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <ReferencedDocumentPicker
          open={showPicker}
          onOpenChange={setShowPicker}
          currentBPCode={onlyReferenceBP ? currentBPCode : undefined}
          allowedDocTypes={getFilteredDocTypes().map((d) => d.code as any)}
          onSelect={(ref) => {
            if (editingIndex !== null) {
              onUpdateReference(editingIndex, ref);
              setEditingIndex(null);
            } else {
              handleAddReference(ref);
            }
          }}
        />
      </TabsContent>

      <TabsContent value="referenced-by" className="overflow-hidden mt-0">
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="w-12 text-center">#</TableHead>
                <TableHead>Transact. Type</TableHead>
                <TableHead>Ref. Document</TableHead>
                <TableHead>Reference Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Ref. Amount</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documentReferencedBy.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-4 text-slate-500">
                    No documents reference this one
                  </TableCell>
                </TableRow>
              ) : (
                documentReferencedBy.map((ref, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="text-center text-xs">{idx + 1}</TableCell>
                    <TableCell className="text-sm">
                      {getReferencableDocumentLabel(ref.TransactType)}
                    </TableCell>
                    <TableCell className="text-sm">{ref.RefDocNum || ref.RefDocEntry}</TableCell>
                    <TableCell className="text-sm text-slate-600">{ref.RefType || "—"}</TableCell>
                    <TableCell className="text-sm text-slate-600">{ref.Date || "—"}</TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {ref.RefAmount ? String(ref.RefAmount) : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">{ref.Remarks || "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </TabsContent>
    </Tabs>
  );
}
