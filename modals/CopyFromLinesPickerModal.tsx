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
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/sap/helpers/currencyFormatter";
import { MergedCopyFromLine } from "@/lib/sap/helpers/copyFromMerge";
import { getUserName } from "@/lib/sap/helpers/userNameCache";

interface CopyFromLinesPickerModalProps {
  open: boolean;
  onClose: () => void;
  lines: MergedCopyFromLine[];
  onConfirm: (lines: MergedCopyFromLine[]) => void;
}

const thClass = "sticky top-0 z-10 bg-zinc-50 text-xs font-semibold shadow-[inset_0_-1px_0_0_theme(colors.zinc.200)]";

export function CopyFromLinesPickerModal({
  open,
  onClose,
  lines,
  onConfirm,
}: CopyFromLinesPickerModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [originatorNames, setOriginatorNames] = useState<Record<number, string>>({});

  useEffect(() => {
    if (open) setSelected(new Set(lines.map((row) => row._mergeKey)));
  }, [open, lines]);

  useEffect(() => {
    if (!open) return;
    const codes = [...new Set(lines.map((row) => row._sourceDocUserSign).filter((c): c is number => c != null && c >= 0))];
    const missing = codes.filter((c) => !(c in originatorNames));
    if (missing.length === 0) return;
    Promise.all(missing.map((code) => getUserName(code))).then((names) => {
      setOriginatorNames((prev) => {
        const next = { ...prev };
        missing.forEach((code, i) => { next[code] = names[i]; });
        return next;
      });
    });
  }, [open, lines, originatorNames]);

  const toggleRow = (mergeKey: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(mergeKey)) next.delete(mergeKey);
      else next.add(mergeKey);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected((prev) => (prev.size === lines.length ? new Set() : new Set(lines.map((row) => row._mergeKey))));
  };

  const handleConfirm = () => {
    onConfirm(lines.filter((row) => selected.has(row._mergeKey)));
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-full sm:max-w-5xl max-w-5xl h-[70vh] flex flex-col p-6 pt-4 overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>Select Lines to Copy</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 border rounded-md mt-3 relative flex flex-col bg-white overflow-hidden">
          <div className="flex-1 overflow-auto [&>div]:overflow-visible">
            <Table className="min-w-full border-separate border-spacing-0">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={`${thClass} w-[40px] pl-3`}>
                    <Checkbox
                      checked={lines.length > 0 && selected.size === lines.length}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead className={thClass}>Doc Num</TableHead>
                  <TableHead className={thClass}>Doc Date</TableHead>
                  <TableHead className={thClass}>Required Date</TableHead>
                  <TableHead className={thClass}>Item Code</TableHead>
                  <TableHead className={thClass}>Description</TableHead>
                  <TableHead className={`${thClass} text-right`}>Qty</TableHead>
                  <TableHead className={thClass}>UoM</TableHead>
                  <TableHead className={`${thClass} text-right`}>Price</TableHead>
                  <TableHead className={thClass}>Originator</TableHead>
                  <TableHead className={thClass}>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="h-40 text-center text-sm text-zinc-400">
                      No lines available.
                    </TableCell>
                  </TableRow>
                ) : (
                  lines.map((row) => {
                    const isChecked = selected.has(row._mergeKey);
                    return (
                      <TableRow
                        key={row._mergeKey}
                        className={isChecked ? "" : "opacity-50"}
                        onClick={() => toggleRow(row._mergeKey)}
                        style={{ cursor: "pointer" }}
                      >
                        <TableCell className="pl-3" onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={isChecked} onCheckedChange={() => toggleRow(row._mergeKey)} />
                        </TableCell>
                        <TableCell className="text-xs text-zinc-700">{row._sourceDocNum}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{(row._sourceDocDate || "").split("T")[0]}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{(row._sourceDocRequiredDate || "").split("T")[0]}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{row.ItemCode}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{row.ItemDescription}</TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">{row.Quantity}</TableCell>
                        <TableCell className="text-xs text-zinc-700">{row.UoMCode}</TableCell>
                        <TableCell className="text-xs text-zinc-700 text-right">
                          {formatCurrency(row.Price ?? row.UnitPrice ?? 0)}
                        </TableCell>
                        <TableCell className="text-xs text-zinc-700">
                          {row._sourceDocUserSign != null ? originatorNames[row._sourceDocUserSign] ?? "" : ""}
                        </TableCell>
                        <TableCell className="text-xs text-zinc-700">{row._sourceDocComments || ""}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter className="mt-4 shrink-0 flex items-center justify-between">
          <div className="text-sm font-semibold">{selected.size} of {lines.length} line(s) selected</div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="button" size="sm" onClick={handleConfirm} disabled={selected.size === 0}>OK</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
