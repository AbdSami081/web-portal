"use client";

import { ui } from "@/lib/ui/classes";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, ChevronUp, Maximize2, Minimize2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface Column {
  key: string;
  label: string;
}

interface GenericModalProps<T> {
  open: boolean;
  onClose: () => void;
  onSelect: (value: any) => void;
  data: T[];
  columns: Column[];
  title: string;
  getSelectValue?: (item: T) => any;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  multiple?: boolean;
  onSearch?: (value: string) => void;
  searchValue?: string;
  onRowClick?: (item: T) => void;
  onRetry?: () => void;
}

type SortDirection = "asc" | "desc" | null;

// Sticky header cell ki common class
const thClass =
  ui.tableHead;

export function GenericModal<T>({
  open,
  onClose,
  onSelect,
  data,
  columns,
  title,
  getSelectValue,
  onLoadMore,
  hasMore,
  isLoading,
  multiple = false,
  onSearch,
  searchValue,
  onRowClick,
  onRetry,
}: GenericModalProps<T>) {
  const [localSearch, setLocalSearch] = useState("");
  const isServerSearch = typeof onSearch === "function";
  const search = isServerSearch ? (searchValue ?? "") : localSearch;
  const [selected, setSelected] = useState<T | null>(null);
  const [selectedItems, setSelectedItems] = useState<T[]>([]);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);

  const handleSearchChange = (value: string) => {
    setSelected(null);
    setSelectedItems([]);
    if (isServerSearch) {
      onSearch!(value);
    } else {
      setLocalSearch(value);
    }
  };

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setSelectedItems([]);
      setIsMaximized(false);
    }
  }, [open]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === "asc" ? "desc" : sortDirection === "desc" ? null : "asc");
      if (sortDirection === "desc") setSortKey(null);
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  const filteredData = (Array.isArray(data) ? data : [])
    .filter((item) =>
      columns.some((col) => {
        const val = String((item as any)[col.key] || "").toLowerCase();
        return val.includes(search.toLowerCase());
      })
    )
    .sort((a, b) => {
      if (!sortKey || !sortDirection) return 0;
      const valA = (a as any)[sortKey];
      const valB = (b as any)[sortKey];
      if (valA < valB) return sortDirection === "asc" ? -1 : 1;
      if (valA > valB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

  const toggleSelectAll = () => {
    if (selectedItems.length === filteredData.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filteredData);
    }
  };

  const toggleSelectItem = (item: T) => {
    if (selectedItems.includes(item)) {
      setSelectedItems(selectedItems.filter((i) => i !== item));
    } else {
      setSelectedItems([...selectedItems, item]);
    }
  };

  // Takes the row explicitly so a double-click commits the row it happened on. Reading
  // `selected` here instead made double-click depend on the click's state update having
  // already been flushed, which is why it silently did nothing.
  const chooseSingle = (item: T) => {
    if (onRowClick) {
      onRowClick(item);
      onClose();
      setSelected(null);
      return;
    }
    const value = getSelectValue ? getSelectValue(item) : (item as any)[columns[0].key];
    onSelect(value);
    onClose();
    setSelected(null);
    setLocalSearch("");
    if (isServerSearch) onSearch!("");
  };

  const handleChoose = () => {
    if (multiple) {
      if (selectedItems.length > 0) {
        const values = selectedItems.map((item) =>
          getSelectValue ? getSelectValue(item) : (item as any)[columns[0].key]
        );
        onSelect(values);
        onClose();
        setSelectedItems([]);
        setLocalSearch("");
        if (isServerSearch) onSearch!("");
      }
    } else if (selected) {
      chooseSingle(selected);
    }
  };

  useEffect(() => {
    setActiveIndex(0);
  }, [open, search]);

  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, Math.max(filteredData.length - 1, 0)));
  }, [filteredData.length]);

  useEffect(() => {
    rowRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, filteredData.length]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (filteredData.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filteredData.length - 1));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }

    if (event.key === "Enter") {
      const item = filteredData[activeIndex];
      if (!item) return;
      event.preventDefault();
      if (multiple) {
        toggleSelectItem(item);
      } else {
        chooseSingle(item);
      }
    }
  };

  const rowBackground = (item: T, isActive: boolean) => {
    const isChosen = multiple ? selectedItems.includes(item) : selected === item;
    if (isChosen) return "bg-zinc-200 hover:bg-zinc-200";
    if (isActive) return "bg-sky-100 hover:bg-sky-100";
    return "hover:bg-zinc-50";
  };

  const showSkeleton = Boolean(isLoading) && (filteredData.length === 0 || isServerSearch);
  const skeletonColSpan = columns.length + (multiple ? 2 : 1);
  const skeletonRowCount = 10;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        onKeyDown={handleKeyDown}
        className={`w-full flex flex-col p-6 pt-4 overflow-hidden transition-all duration-200 ${
          isMaximized
            ? "sm:max-w-[98vw] max-w-[98vw] h-[96vh]"
            : "sm:max-w-6xl max-w-6xl h-[85vh]"
        }`}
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
          <span className="sr-only">{isMaximized ? "Restore" : "Maximize"}</span>
        </button>

        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="shrink-0 mt-2">
          <Input
            autoFocus
            placeholder="Search..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full"
          />
        </div>

        <div className="flex-1 min-h-0 border rounded-t-lg mt-3 relative flex flex-col bg-white overflow-hidden">
          {/* [&>div]:overflow-visible: shadcn Table ka internal wrapper scroll na kare, bahar wala div hi scroll kare */}
          <div className="flex-1 overflow-auto [&>div]:overflow-visible">
            <Table className="min-w-full border-separate border-spacing-0">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {multiple && (
                    <TableHead className={`${thClass} w-[50px]`}>
                      <Checkbox
                        checked={filteredData.length > 0 && selectedItems.length === filteredData.length}
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                  )}
                  <TableHead className={`${thClass} w-[60px] px-3 py-1 text-xs font-semibold`}>S#</TableHead>
                  {columns.map((col) => (
                    <TableHead
                      key={col.key}
                      className={`${thClass} cursor-pointer select-none px-3 py-1 text-xs font-semibold whitespace-nowrap`}
                      onClick={() => handleSort(col.key)}
                    >
                      <div className="flex items-center gap-1.5 justify-between">
                        <span>{col.label}</span>
                        <span className="shrink-0">
                          {sortKey === col.key ? (
                            sortDirection === "asc" ? (
                              <ChevronUp className="w-3 h-3 text-white" />
                            ) : sortDirection === "desc" ? (
                              <ChevronDown className="w-3 h-3 text-white" />
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-30" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-30" />
                          )}
                        </span>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {showSkeleton ? (
                  Array.from({ length: skeletonRowCount }).map((_, rowIdx) => (
                    <TableRow key={`skeleton-${rowIdx}`} className="animate-pulse">
                      {multiple && (
                        <TableCell>
                          <div className="h-4 w-4 rounded bg-zinc-200" />
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="h-3 w-4 rounded bg-zinc-200" />
                      </TableCell>
                      {columns.map((col) => (
                        <TableCell key={col.key} className="px-3 py-1">
                          <div className="h-3 w-full max-w-[120px] rounded bg-zinc-200" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={skeletonColSpan} className="h-40 text-center text-sm text-zinc-400">
                      <div className="flex flex-col items-center gap-2">
                        <span>No records found.</span>
                        {onRetry && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onRetry}
                            disabled={isLoading}
                          >
                            {isLoading ? "Retrying..." : "Retry"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredData.map((item, index) => (
                    <TableRow
                      key={index}
                      ref={(node) => {
                        rowRefs.current[index] = node;
                      }}
                      className={`cursor-pointer transition-colors ${rowBackground(
                        item,
                        index === activeIndex
                      )}`}
                      onClick={() => {
                        setActiveIndex(index);
                        if (multiple) {
                          toggleSelectItem(item);
                        } else if (onRowClick) {
                          onRowClick(item);
                        } else {
                          setSelected(item);
                        }
                      }}
                      onDoubleClick={!multiple ? () => chooseSingle(item) : undefined}
                    >
                      {multiple && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedItems.includes(item)}
                            onCheckedChange={() => toggleSelectItem(item)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="px-3 py-1 text-zinc-500 font-mono text-xs">{index + 1}</TableCell>
                      {columns.map((col) => {
                        const rawVal = col.key === "index"
                          ? index + 1
                          : (item as any)[col.key] ?? (item as any)[col.key.charAt(0).toLowerCase() + col.key.slice(1)] ?? (item as any)[col.key.toUpperCase()] ?? "";

                        const displayVal = typeof rawVal === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawVal)
                          ? rawVal.split("T")[0]
                          : (typeof rawVal === "object" && rawVal !== null)
                            ? JSON.stringify(rawVal)
                            : String(rawVal);

                        return (
                          <TableCell key={col.key} className="px-3 py-1 text-xs text-zinc-700 whitespace-nowrap max-w-xs truncate">
                            {displayVal}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!showSkeleton && hasMore && data.length >= 20 && (
            <div className="p-2 border-t bg-zinc-50 shrink-0">
              <Button
                type="button"
                variant="ghost"
                className="w-full text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 h-8 text-xs"
                onClick={onLoadMore}
                disabled={isLoading}
              >
                {isLoading ? "Loading..." : "Load More"}
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="mt-4 shrink-0 flex gap-2 justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="button" size="sm" onClick={handleChoose} disabled={multiple ? selectedItems.length === 0 : !selected}>
            Choose Selected
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}