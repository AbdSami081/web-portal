"use client"
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Maximize2, Minimize2 } from "lucide-react";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { getCustomers } from "@/api+/sap/master-data/business-partners";
import { useGlobalRights } from "@/hooks/useDocumentRights";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (bp: BusinessPartner) => void;
  cardType?: string;
}

export function BusinessPartnerSelectorDialog({
  open,
  onClose,
  onSelect,
  cardType = ""
}: Props) {
  const { allowedActions } = useGlobalRights();
  const canShowBalance = allowedActions.includes("ShowBPBalances");
  const [items, setItems] = useState<BusinessPartner[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const hasFetchedRef = useRef(false);

  const gridCols = canShowBalance ? "grid-cols-3" : "grid-cols-2";

  const fetchPartners = async (searchText: string, pageNum: number, append = true) => {
    setLoading(true);
    const top = 20;
    const skip = (pageNum - 1) * top;

    const data = await getCustomers(searchText, skip, top, cardType);

    if (data && data.length > 0) {
      setItems((prev) => (append ? [...prev, ...data] : [...data]));
      setHasMore(data.length === top);
    } else {
      if (!append) setItems([]);
      setHasMore(false);
    }
    setLoading(false);
  };

  const debouncedSearch = useDebouncedCallback((value: string) => {
    setItems([]);
    setPage(1);
    fetchPartners(value, 1, false);
  }, 500);

  useEffect(() => {
    if (open && !hasFetchedRef.current) {
      fetchPartners("", 1, false);
      hasFetchedRef.current = true;
    }
  }, [open]);

  useEffect(() => {
    if (page > 1) fetchPartners(search, page);
  }, [page]);

  const handleLoadMore = () => {
    if (hasMore && !loading) setPage((prev) => prev + 1);
  };

  const handleSelect = (bp: BusinessPartner) => {
    onSelect(bp);
    handleClose();
  };

  const handleClose = () => {
    setSearch("");
    setItems([]);
    setPage(1);
    setHasMore(true);
    setIsMaximized(false);
    hasFetchedRef.current = false;
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className={`flex flex-col transition-all duration-200 ${
          isMaximized
            ? "sm:max-w-[98vw] max-w-[98vw] h-[96vh]"
            : "sm:max-w-3xl max-w-3xl"
        }`}
      >
        {/* Maximize / Restore: X button ke left mein */}
        <button
          type="button"
          onClick={() => setIsMaximized((prev) => !prev)}
          title={isMaximized ? "Restore" : "Maximize"}
          className="absolute right-10 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none"
        >
          {isMaximized ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
          <span className="sr-only">{isMaximized ? "Restore" : "Maximize"}</span>
        </button>

        <DialogHeader className="shrink-0">
          <DialogTitle>Select Business Partner</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 mb-2 shrink-0">
          <Input
            placeholder="Search customers..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              debouncedSearch(e.target.value);
            }}
          />
        </div>

        {/* Table wrapper: header fixed, sirf rows scroll hongi */}
        <div
          className={`border rounded-t-lg flex flex-col overflow-hidden ${
            isMaximized ? "flex-1 min-h-0" : "h-80"
          }`}
        >
          {/* Fixed header */}
          <div
            className={`grid ${gridCols} gap-2 text-xs font-semibold px-3 py-1.5 bg-brand-dark-soft text-white shrink-0`}
          >
            <div>Code</div>
            <div>Name</div>
            {canShowBalance && <div className="text-right">Balance</div>}
          </div>

          {/* Scrollable rows */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="divide-y">
              {items.map((bp) => (
                <button
                  key={bp.CardCode}
                  className={`grid ${gridCols} gap-2 px-3 py-1 text-xs hover:bg-gray-50 w-full text-left`}
                  onClick={() => handleSelect(bp)}
                >
                  <div>{bp.CardCode}</div>
                  <div>{bp.CardName}</div>
                  {canShowBalance && <div className="text-right">{bp.Balance}</div>}
                </button>
              ))}

              {hasMore && (
                <div className="text-center py-4">
                  <Button
                    variant="ghost"
                    disabled={loading}
                    onClick={handleLoadMore}
                  >
                    {loading ? "Loading..." : "Load More"}
                  </Button>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        <div className="flex justify-end mt-4 shrink-0">
          <Button
            variant="outline"
            className="bg-gray-900 text-white"
            onClick={handleClose}
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}