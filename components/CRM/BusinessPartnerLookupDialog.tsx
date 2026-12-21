"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BusinessPartnerContactLookup,
  BusinessPartnerLookup,
  getBusinessPartners,
} from "@/api+/sap/BusinessPartner/BPService";
import { getSapErrorMessage } from "@/lib/errorHelper";

type PartnerRow = { partner: BusinessPartnerLookup; contact: BusinessPartnerContactLookup | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (partner: BusinessPartnerLookup, contact: BusinessPartnerContactLookup | null) => void;
};

export function BusinessPartnerLookupDialog({ open, onOpenChange, onSelect }: Props) {
  const [partners, setPartners] = useState<BusinessPartnerLookup[]>([]);
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    getBusinessPartners()
      .then((items) => { if (active) setPartners(items); })
      .catch((error) => { if (active) toast.error(getSapErrorMessage(error) || "Business Partners could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open]);

  const rows = useMemo<PartnerRow[]>(() => {
    const search = query.trim().toLowerCase();
    return partners.flatMap((partner) => {
      const contacts = partner.ContactEmployees.length ? partner.ContactEmployees : [null];
      return contacts
        .map((contact) => ({ partner, contact }))
        .filter(({ partner: bp, contact }) => !search ||
          bp.CardCode.toLowerCase().includes(search) ||
          bp.CardName.toLowerCase().includes(search) ||
          (contact?.Name ?? "").toLowerCase().includes(search));
    });
  }, [partners, query]);

  const choose = () => {
    const row = rows.find(({ partner, contact }) => `${partner.CardCode}:${contact?.InternalCode ?? ""}` === selectedKey);
    if (!row) {
      toast.error("Select a Business Partner row first.");
      return;
    }
    onSelect(row.partner, row.contact);
    setQuery("");
    setSelectedKey(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader><DialogTitle>Select Business Partner and Contact</DialogTitle></DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search BP code, BP name, or contact..." className="pl-9" />
        </div>
        <ScrollArea className="h-[55vh] rounded border">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-muted text-left text-xs uppercase">
              <tr>
                <th className="border-b px-3 py-2">BP Code</th>
                <th className="border-b px-3 py-2">BP Name</th>
                <th className="border-b px-3 py-2">Contact</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ partner, contact }) => {
                const key = `${partner.CardCode}:${contact?.InternalCode ?? ""}`;
                return (
                  <tr
                    key={key}
                    onClick={() => setSelectedKey(key)}
                    className={`cursor-pointer hover:bg-muted/60 ${selectedKey === key ? "bg-muted" : ""}`}
                  >
                    <td className="border-b px-3 py-2">{partner.CardCode}</td>
                    <td className="border-b px-3 py-2">{partner.CardName}</td>
                    <td className="border-b px-3 py-2">{contact?.Name || "—"}</td>
                  </tr>
                );
              })}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={3} className="py-12 text-center text-muted-foreground">No Business Partners found.</td></tr>
              )}
              {loading && <tr><td colSpan={3} className="py-12 text-center text-muted-foreground">Loading Business Partners…</td></tr>}
            </tbody>
          </table>
        </ScrollArea>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={choose} disabled={!selectedKey}>Choose</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
