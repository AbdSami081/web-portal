"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useBinLocationStore } from "@/stores/useBinLocationStore";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (code: string) => void;
}

export function BinLocationSelectorDialog({ open, onClose, onSelect }: Props) {
  const bins = useBinLocationStore((s) => s.bins);
  const isLoading = useBinLocationStore((s) => s.isLoading);
  const loadBinLocations = useBinLocationStore((s) => s.loadBinLocations);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    loadBinLocations();
  }, [open, loadBinLocations]);

  const handleClose = () => {
    setSearch("");
    onClose();
  };

  const handleSelect = (code: string) => {
    onSelect(code);
    handleClose();
  };

  const filteredBins = useMemo(() => {
    const term = search.toLowerCase();
    return bins.filter(
      (b) =>
        b.BinCode?.toLowerCase().includes(term) ||
        b.Warehouse?.toLowerCase().includes(term)
    );
  }, [bins, search]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Select Bin Location</DialogTitle>
        </DialogHeader>

        <div className="mb-2">
          <Input
            placeholder="Search bin code or warehouse..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <ScrollArea className="h-72 border rounded">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="p-2 text-left">Bin Code</th>
                <th className="p-2 text-left">Warehouse</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading ? (
                <tr>
                  <td colSpan={2} className="p-4 text-center">
                    Loading bin locations...
                  </td>
                </tr>
              ) : filteredBins.length === 0 ? (
                <tr>
                  <td colSpan={2} className="p-4 text-center">
                    {bins.length === 0 ? "No bin locations found." : "No bins match your search."}
                  </td>
                </tr>
              ) : (
                filteredBins.map((b) => (
                  <tr
                    key={b.AbsEntry}
                    onClick={() => handleSelect(b.BinCode)}
                    className="hover:bg-gray-100 cursor-pointer"
                  >
                    <td className="p-2 font-medium">{b.BinCode}</td>
                    <td className="p-2">{b.Warehouse || ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollArea>

        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
