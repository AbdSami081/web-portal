"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { OpenDownPaymentDocument, DownPaymentDrawRow } from "@/types/downPaymentDraw.type";

interface DownPaymentsToDrawModalProps {
  open: boolean;
  onClose: () => void;
  cardCode: string | null | undefined;
  currency: string;
  fetchOpenDownPayments: (cardCode: string) => Promise<OpenDownPaymentDocument[]>;
  existingRows: DownPaymentDrawRow[];
  onConfirm: (rows: DownPaymentDrawRow[]) => void;
}

interface DrawState {
  net: number;
  tax: number;
  gross: number;
}

export function DownPaymentsToDrawModal({
  open,
  onClose,
  cardCode,
  currency,
  fetchOpenDownPayments,
  existingRows,
  onConfirm,
}: DownPaymentsToDrawModalProps) {
  const [documents, setDocuments] = useState<OpenDownPaymentDocument[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [drawState, setDrawState] = useState<Record<number, DrawState>>({});

  useEffect(() => {
    if (!open) return;
    setSelected(new Set(existingRows.map((r) => r.DocEntry)));
    setDrawState(
      Object.fromEntries(
        existingRows.map((r) => [
          r.DocEntry,
          { net: r.NetAmountToDraw, tax: r.TaxAmountToDraw, gross: r.GrossAmountToDraw },
        ])
      )
    );

    if (!cardCode) {
      setDocuments([]);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    fetchOpenDownPayments(cardCode)
      .then((docs) => {
        if (!cancelled) setDocuments(docs);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cardCode]);

  const taxRateFor = (doc: OpenDownPaymentDocument) =>
    doc.OpenNet > 0 ? doc.OpenTax / doc.OpenNet : 0;

  const toggleSelected = (doc: OpenDownPaymentDocument) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(doc.DocEntry)) {
        next.delete(doc.DocEntry);
      } else {
        next.add(doc.DocEntry);
        setDrawState((state) => ({
          ...state,
          [doc.DocEntry]: state[doc.DocEntry] ?? { net: doc.OpenNet, tax: doc.OpenTax, gross: doc.OpenGross },
        }));
      }
      return next;
    });
  };

  const setNetAmount = (doc: OpenDownPaymentDocument, value: number) => {
    if (value > doc.OpenNet) {
      toast.error(`Net Amount To Draw cannot exceed the open amount (${formatCurrency(doc.OpenNet)})`);
    }
    const net = Math.min(Math.max(0, value), doc.OpenNet);
    const taxRate = taxRateFor(doc);
    const tax = net * taxRate;
    setDrawState((prev) => ({ ...prev, [doc.DocEntry]: { net, tax, gross: net + tax } }));
  };

  const setGrossAmount = (doc: OpenDownPaymentDocument, value: number) => {
    if (value > doc.OpenGross) {
      toast.error(`Gross Amount To Draw cannot exceed the open amount (${formatCurrency(doc.OpenGross)})`);
    }
    const gross = Math.min(Math.max(0, value), doc.OpenGross);
    const taxRate = taxRateFor(doc);
    const net = taxRate > 0 ? gross / (1 + taxRate) : gross;
    const tax = gross - net;
    setDrawState((prev) => ({ ...prev, [doc.DocEntry]: { net, tax, gross } }));
  };

  const handleConfirm = () => {
    const rows: DownPaymentDrawRow[] = documents
      .filter((doc) => selected.has(doc.DocEntry) && (drawState[doc.DocEntry]?.net ?? 0) > 0)
      .map((doc) => {
        const state = drawState[doc.DocEntry] ?? { net: doc.OpenNet, tax: doc.OpenTax, gross: doc.OpenGross };
        return {
          DocEntry: doc.DocEntry,
          DocNum: doc.DocNum,
          OpenNet: doc.OpenNet,
          OpenTax: doc.OpenTax,
          OpenGross: doc.OpenGross,
          NetAmountToDraw: state.net,
          TaxAmountToDraw: state.tax,
          GrossAmountToDraw: state.gross,
        };
      });
    onConfirm(rows);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl w-full h-[70vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>Down Payments to Draw</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 border rounded-md mt-3 relative flex flex-col bg-white overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            <Table className="min-w-full border-collapse">
              <TableHeader className="bg-zinc-50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="w-[50px] bg-zinc-50" />
                  <TableHead className="bg-zinc-50 text-xs font-semibold">Doc Num</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold">Doc Date</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Total Net</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Total Tax</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Total Gross</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Open Net</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Open Tax</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Open Gross</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Net Amount To Draw</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Tax Amount To Draw</TableHead>
                  <TableHead className="bg-zinc-50 text-xs font-semibold text-right">Gross Amount To Draw</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-40 text-center text-sm text-zinc-400">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-40 text-center text-sm text-zinc-400">
                      No open down payments found.
                    </TableCell>
                  </TableRow>
                ) : (
                  documents.map((doc) => {
                    const isSelected = selected.has(doc.DocEntry);
                    const state = drawState[doc.DocEntry] ?? { net: doc.OpenNet, tax: doc.OpenTax, gross: doc.OpenGross };
                    return (
                      <TableRow key={doc.DocEntry} className={isSelected ? "bg-zinc-100/70" : ""}>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={isSelected} onCheckedChange={() => toggleSelected(doc)} />
                        </TableCell>
                        <TableCell className="text-xs text-zinc-700">{doc.DocNum}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{(doc.DocDate || "").split("T")[0]}</TableCell>
                        <TableCell className="text-xs text-zinc-500 text-right">{formatCurrency(doc.NetTotal)}</TableCell>
                        <TableCell className="text-xs text-zinc-500 text-right">{formatCurrency(doc.TaxTotal)}</TableCell>
                        <TableCell className="text-xs text-zinc-500 text-right">{formatCurrency(doc.GrossTotal)}</TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">{formatCurrency(doc.OpenNet)}</TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">{formatCurrency(doc.OpenTax)}</TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">{formatCurrency(doc.OpenGross)}</TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="any"
                            min={0}
                            max={doc.OpenNet}
                            className="h-7 text-right w-28 ml-auto"
                            value={state.net}
                            disabled={!isSelected}
                            onChange={(e) => setNetAmount(doc, Number(e.target.value) || 0)}
                          />
                        </TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">{formatCurrency(state.tax)}</TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="any"
                            min={0}
                            max={doc.OpenGross}
                            className="h-7 text-right w-28 ml-auto"
                            value={state.gross}
                            disabled={!isSelected}
                            onChange={(e) => setGrossAmount(doc, Number(e.target.value) || 0)}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter className="mt-4 shrink-0 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="button" size="sm" onClick={handleConfirm}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
