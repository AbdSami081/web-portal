import { ui } from "@/lib/ui/classes";
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Maximize2, Minimize2 } from "lucide-react";

import { Item } from "@/types/sales/Item.type";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import {
  getItemsList,
  getItemsByCodes,
  type ItemUsage,
} from "@/api+/sap/master-data/items";
import { getResourcesList } from "@/api+/sap/master-data/resources";

type SelectorType = "item" | "service";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelectItems: (items: Item[]) => void;
  multiple?: boolean;

  // item = Items
  // service = Resources
  type?: SelectorType;
  showTypeToggle?: boolean;

  // Restricts the item list to the OITM usage flag matching the document
  // module this picker was opened from (SellItem for sales, PrchseItem for
  // purchase, InvntItem for inventory/production), so e.g. a non-sales item
  // never shows up in the Sales item picker.
  itemUsage?: ItemUsage;
}

// Sticky header cell ki common class
const thClass =
  ui.tableHead;

export function ItemSelectorDialog({
  open,
  onClose,
  onSelectItems,
  multiple = true,
  type = "item",
  showTypeToggle = false,
  itemUsage,
}: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [selectorType, setSelectorType] = useState<SelectorType>(type);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(
    null,
  );
  const [isMaximized, setIsMaximized] = useState(false);

  const top = 20;

  const hasFetchedRef = useRef(false);
  const selectedItemsRef = useRef<Map<string, Item>>(new Map());

  const normalizeResource = (resource: any): Item => ({
    ...resource,

    ItemCode: resource.ItemCode || resource.Code || resource.VisCode || "",

    ItemName:
      resource.ItemName || resource.Name || resource.ItemDescription || "",

    ItemDescription:
      resource.ItemDescription || resource.Name || resource.ItemName || "",

    SelectorType: "resource",
  });

  const fetchItems = async (
    searchValue: string,
    pageNumber: number,
    append = true,
    currentType: SelectorType = selectorType,
  ) => {
    setLoading(true);

    const skip = (pageNumber - 1) * top;

    try {
      /**
       * SERVICE
       * Load Resources
       */
      if (currentType === "service") {
        const resources = await getResourcesList();

        const query = searchValue.trim().toLowerCase();

        const filteredResources = query
          ? resources.filter((resource: any) => {
              const code = String(
                resource.Code || resource.VisCode || resource.ItemCode || "",
              ).toLowerCase();

              const name = String(
                resource.Name ||
                  resource.ItemName ||
                  resource.ItemDescription ||
                  "",
              ).toLowerCase();

              return code.includes(query) || name.includes(query);
            })
          : resources;

        const normalizedResources = filteredResources.map(normalizeResource);

        setItems(normalizedResources);
        setHasMore(false);

        return;
      }

      /**
       * ITEM
       * Load Items
       */
      const res = await getItemsList(searchValue, skip, top, itemUsage);

      setItems((prev) => (append ? [...prev, ...res] : res));

      setHasMore(res.length === top);
    } catch (err) {
      console.error(
        `Failed to fetch ${currentType === "service" ? "resources" : "items"}`,
        err,
      );
    } finally {
      setLoading(false);
    }
  };

  const debouncedSearch = useDebouncedCallback((value: string) => {
    setItems([]);
    setPage(1);

    fetchItems(value, 1, false);
  }, 500);

  useEffect(() => {
    if (page > 1) {
      fetchItems(search, page, true);
    }
  }, [page]);

  useEffect(() => {
    if (open && !hasFetchedRef.current) {
      fetchItems("", 1, false);

      hasFetchedRef.current = true;
    }
  }, [open]);

  const handleLoadMore = () => {
    if (hasMore && !loading) {
      setPage((prev) => prev + 1);
    }
  };

  const handleSelectorTypeChange = (value: SelectorType) => {
    setSelectorType(value);
    setSelectedCodes([]);
    selectedItemsRef.current.clear();
    setSearch("");
    setItems([]);
    setPage(1);
    setHasMore(true);
    setLastSelectedIndex(null);
    fetchItems("", 1, false, value);
  };

  // BOM items (jin par backend ne ChildItems attach kiye hain) ke components
  // ko bhi selection ke sath add karna hai - SAP jaisa behavior. ChildItems
  // mein sirf ItemCode/ItemName/Quantity aate hain, isliye unki poori
  // item-master details (price, warehouse, UoM, tax) yahan GetItemsByCodes se
  // la kar merge karte hain, taake child row bhi utni hi complete bane jitni
  // normal item select karne par banti hai - sirf Quantity BOM wali rehti hai.
  const expandWithChildItems = async (selected: Item[]): Promise<Item[]> => {
    const childCodes = Array.from(
      new Set(
        selected
          .flatMap((item: any) =>
            Array.isArray(item.ChildItems) ? item.ChildItems : [],
          )
          .map((child: any) => child.ItemCode)
          .filter(Boolean),
      ),
    );

    let childDetailsByCode = new Map<string, Item>();

    if (childCodes.length > 0) {
      try {
        const childDetails = await getItemsByCodes(childCodes);
        childDetailsByCode = new Map(
          childDetails.map((d) => [d.ItemCode, d]),
        );
      } catch (err) {
        console.error("Failed to fetch BOM child item details", err);
      }
    }

    const result: Item[] = [];

    selected.forEach((item: any) => {
      result.push(item);

      const children = Array.isArray(item.ChildItems) ? item.ChildItems : [];

      children.forEach((child: any) => {
        const fullDetails = childDetailsByCode.get(child.ItemCode);

        result.push({
          ...(fullDetails || {
            ItemCode: child.ItemCode,
            ItemName: child.ItemName,
          }),
          Quantity: child.Quantity || 1,
        } as Item);
      });
    });

    return result;
  };

  const handleConfirm = () => {
    const selectedItems = selectedCodes
      .map((code) => selectedItemsRef.current.get(code))
      .filter((item): item is Item => Boolean(item));

    setSubmitting(true);

    setTimeout(async () => {
      const itemsWithChildren = await expandWithChildItems(selectedItems);

      onSelectItems(itemsWithChildren);

      handleClose();

      setSubmitting(false);
    }, 0);
  };

  const handleClose = () => {
    setSelectedCodes([]);
    selectedItemsRef.current.clear();
    setSearch("");
    setItems([]);
    setPage(1);
    setHasMore(true);
    setLastSelectedIndex(null);
    setSelectorType(type);
    setIsMaximized(false);
    hasFetchedRef.current = false;

    onClose();
  };

  const handleRowClick = (
    idx: number,
    itemCode: string,
    e: React.MouseEvent,
  ) => {
    let newSelectedCodes = [...selectedCodes];

    /**
     * SINGLE SELECT
     */
    if (!multiple) {
      newSelectedCodes = [itemCode];
      selectedItemsRef.current.clear();
      selectedItemsRef.current.set(itemCode, items[idx]);
    } else if (e.shiftKey && lastSelectedIndex !== null) {

    /**
     * SHIFT SELECT
     */
      const start = Math.min(lastSelectedIndex, idx);

      const end = Math.max(lastSelectedIndex, idx);

      const rangeSlice = items.slice(start, end + 1);
      const rangeItems = rangeSlice.map((item) => item.ItemCode);
      rangeSlice.forEach((item) =>
        selectedItemsRef.current.set(item.ItemCode, item),
      );

      newSelectedCodes = Array.from(
        new Set([...newSelectedCodes, ...rangeItems]),
      );
    } else {

    /**
     * NORMAL MULTI SELECT
     */
      if (newSelectedCodes.includes(itemCode)) {
        newSelectedCodes = newSelectedCodes.filter((code) => code !== itemCode);
        selectedItemsRef.current.delete(itemCode);
      } else {
        newSelectedCodes.push(itemCode);
        selectedItemsRef.current.set(itemCode, items[idx]);
      }

      setLastSelectedIndex(idx);
    }

    setSelectedCodes(newSelectedCodes);
  };

  const showSkeleton = loading && items.length === 0;

  const skeletonRowCount = 8;

  const isService = selectorType === "service";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className={`w-full flex flex-col transition-all duration-200 ${
          isMaximized
            ? "sm:max-w-[98vw] max-w-[98vw] h-[96vh]"
            : "sm:max-w-4xl max-w-4xl"
        }`}
        style={{
          maxHeight: "none",
        }}
      >
        {/* Maximize / Restore: X button ke bilkul left me, same line par */}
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
          <span className="sr-only">
            {isMaximized ? "Restore" : "Maximize"}
          </span>
        </button>

        <DialogHeader className="shrink-0">
          <DialogTitle>
            {isService ? "Select Services" : "Select Items"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 mb-2 shrink-0">
          {showTypeToggle && (
            <Select
              value={selectorType}
              onValueChange={(value: SelectorType) =>
                handleSelectorTypeChange(value)
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="item">Item</SelectItem>
                <SelectItem value="service">Resource</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Input
            placeholder={isService ? "Search resources..." : "Search items..."}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);

              debouncedSearch(e.target.value);
            }}
          />
        </div>

        {/* ScrollArea ki jagah normal scroll div: sticky header ke liye */}
        <div
          className={`border rounded-t-lg overflow-auto ${
            isMaximized ? "flex-1 min-h-0" : "h-80"
          }`}
        >
          <table className="w-full table-auto text-sm border-separate border-spacing-0">
            <thead>
              <tr>
                {multiple && <th className={`${thClass} w-10`}>Select</th>}

                <th className={thClass}>
                  {isService ? "Resource Code" : "Item Code"}
                </th>

                <th className={thClass}>
                  {isService ? "Resource Name" : "Item Description"}
                </th>

                <th className={thClass}>
                  {isService ? "Type" : "In Stock"}
                </th>
              </tr>
            </thead>

            <tbody>
              {showSkeleton
                ? Array.from({
                    length: skeletonRowCount,
                  }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`} className="animate-pulse">
                      {multiple && (
                        <td className="p-2">
                          <div className="h-4 w-4 rounded bg-gray-200" />
                        </td>
                      )}

                      <td className="p-2">
                        <div className="h-4 w-20 rounded bg-gray-200" />
                      </td>

                      <td className="p-2">
                        <div className="h-4 w-48 rounded bg-gray-200" />
                      </td>

                      <td className="p-2">
                        <div className="h-4 w-14 rounded bg-gray-200" />
                      </td>
                    </tr>
                  ))
                : items.map((item, idx) => (
                    <tr
                      key={`${item.ItemCode}-${idx}`}
                      className={`hover:bg-gray-50 cursor-pointer ${
                        selectedCodes.includes(item.ItemCode)
                          ? "bg-blue-100"
                          : ""
                      }`}
                      onClick={(e) => handleRowClick(idx, item.ItemCode, e)}
                      onDoubleClick={() => !multiple && handleConfirm()}
                    >
                      {multiple && (
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={selectedCodes.includes(item.ItemCode)}
                            readOnly
                          />
                        </td>
                      )}

                      <td className="p-2">{item.ItemCode}</td>

                      <td className="p-2">{item.ItemName}</td>

                      <td className="p-2">
                        {isService
                          ? item.Type === "rtLabor"
                            ? "Labour"
                            : item.Type === "rtMachine"
                              ? "Machine"
                              : item.Type === "rtOther"
                                ? "Other"
                                : item.Type
                          : item.OnHand}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>

          {!showSkeleton && hasMore && (
            <div className="text-center py-4">
              <Button
                type="button"
                variant="ghost"
                disabled={loading}
                onClick={handleLoadMore}
              >
                {loading ? "Loading..." : "Load More"}
              </Button>
            </div>
          )}
        </div>

        <div className="flex justify-end mt-4 gap-2 shrink-0">
          <div className="mr-auto">
            <span className="text-sm text-muted-foreground">
              {items.length} {isService ? "resources" : "items"}
            </span>
          </div>

          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleConfirm}
            disabled={selectedCodes.length === 0}
            className={ui.btnAccent}
          >
            {submitting
              ? "Adding..."
              : multiple
                ? `Add ${selectedCodes.length} ${
                    isService ? "Resource(s)" : "Item(s)"
                  }`
                : isService
                  ? "Add Resource"
                  : "Add Item"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}