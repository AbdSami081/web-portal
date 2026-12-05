"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { AppLabel } from "@/components/Custom/AppLabel";
import { toast } from "sonner";
import { DocumentReference } from "@/types/documentReference.type";
import { REFERENCEABLE_DOCUMENTS, getReferencableDocumentLabel } from "@/lib/config/referencedDocuments";
import { getDocumentsList } from "@/api+/sap/common/documentService";

interface ReferencedDocumentPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBPCode?: string;
  allowedDocTypes?: number[];
  onSelect?: (ref: DocumentReference) => void;
}

export function ReferencedDocumentPicker({
  open,
  onOpenChange,
  currentBPCode,
  allowedDocTypes = [],
  onSelect,
}: ReferencedDocumentPickerProps) {
  const [selectedTransactType, setSelectedTransactType] = useState<string>("");
  const [documents, setDocuments] = useState<any[]>([]);
  const [filteredDocuments, setFilteredDocuments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [extDocNum, setExtDocNum] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const getFilteredTransactTypes = () => {
    if (!allowedDocTypes || allowedDocTypes.length === 0) {
      return REFERENCEABLE_DOCUMENTS;
    }
    return REFERENCEABLE_DOCUMENTS.filter((d) => allowedDocTypes.includes(d.code as any));
  };

  useEffect(() => {
    if (!selectedTransactType) return;

    const docConfig = REFERENCEABLE_DOCUMENTS.find(
      (d) => String(d.code) === selectedTransactType
    );
    if (!docConfig) return;

    setIsLoading(true);
    getDocumentsList(docConfig.label, 0, 100)
      .then((docs) => {
        setDocuments(docs);
        setFilteredDocuments(docs);
      })
      .catch((error) => {
        console.error("Failed to load documents:", error);
        toast.error(`Failed to load ${docConfig.label}s`);
      })
      .finally(() => setIsLoading(false));
  }, [selectedTransactType]);

  useEffect(() => {
    if (!searchQuery) {
      setFilteredDocuments(documents);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = documents.filter(
      (doc) =>
        String(doc.DocNum).includes(query) ||
        (doc.CardName && doc.CardName.toLowerCase().includes(query)) ||
        (doc.DocDate && doc.DocDate.includes(query))
    );
    setFilteredDocuments(filtered);
  }, [searchQuery, documents]);

  const handleSelect = () => {
    if (!selectedTransactType || !selectedDoc) {
      toast.error("Please select a transaction type and document");
      return;
    }

    const docConfig = REFERENCEABLE_DOCUMENTS.find(
      (d) => String(d.code) === selectedTransactType
    );

    const reference: DocumentReference = {
      TransactType: Number(selectedTransactType),
      RefDocEntry: selectedDoc.DocEntry || selectedDoc.DocNum,
      RefDocNum: String(selectedDoc.DocNum),
      ExtDocNum: extDocNum || undefined,
      RefType: docConfig?.refType,
      Remarks: remarks || undefined,
      Date: selectedDoc.DocDate,
    };

    onSelect?.(reference);
    handleClose();
  };

  const handleClose = () => {
    setSelectedTransactType("");
    setDocuments([]);
    setFilteredDocuments([]);
    setSearchQuery("");
    setSelectedDoc(null);
    setExtDocNum("");
    setRemarks("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-screen overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Referenced Document</DialogTitle>
          <DialogDescription>
            Select a transaction type and document to reference
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <AppLabel htmlFor="transactType">Transaction Type</AppLabel>
              <Select value={selectedTransactType} onValueChange={setSelectedTransactType}>
                <SelectTrigger id="transactType" className="w-full mt-1">
                  <SelectValue placeholder="Select a transaction type" />
                </SelectTrigger>
                <SelectContent>
                  {getFilteredTransactTypes().map((docType) => (
                    <SelectItem key={docType.code} value={String(docType.code)}>
                      {docType.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedTransactType && (
              <>
                <div>
                  <AppLabel htmlFor="search">Search Documents</AppLabel>
                  <Input
                    id="search"
                    placeholder="Search by Doc Number, Customer, or Date..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <AppLabel>Select Document</AppLabel>
                  <div className="border rounded-lg overflow-hidden mt-1">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50">
                          <TableHead className="w-12">#</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Customer/Vendor</TableHead>
                          <TableHead>Doc Number</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isLoading ? (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-4">
                              Loading documents...
                            </TableCell>
                          </TableRow>
                        ) : filteredDocuments.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-4 text-slate-500">
                              No documents found
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredDocuments.map((doc, idx) => (
                            <TableRow
                              key={idx}
                              onClick={() => setSelectedDoc(doc)}
                              className={`cursor-pointer ${
                                selectedDoc?.DocEntry === doc.DocEntry ? "bg-blue-50" : ""
                              }`}
                            >
                              <TableCell className="text-xs">{idx + 1}</TableCell>
                              <TableCell className="text-sm">{doc.DocDate || "—"}</TableCell>
                              <TableCell className="text-sm">
                                {doc.CardName || doc.CardCode || "—"}
                              </TableCell>
                              <TableCell className="text-sm">{doc.DocNum}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div>
                  <AppLabel htmlFor="extDocNum">External Document Number</AppLabel>
                  <Input
                    id="extDocNum"
                    placeholder="Optional external reference number"
                    value={extDocNum}
                    onChange={(e) => setExtDocNum(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <AppLabel htmlFor="remarks">Remarks</AppLabel>
                  <Textarea
                    id="remarks"
                    placeholder="Optional remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="mt-1"
                    rows={3}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleSelect} disabled={!selectedTransactType || !selectedDoc}>
            Add Reference
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
