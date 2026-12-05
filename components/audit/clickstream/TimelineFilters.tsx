"use client";

import { ArrowUpDown, ChevronsDownUp, ChevronsUpDown, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ALL_EVENT_TYPES } from "./clickstream-utils";
import { NormalizedEventType } from "./types";

interface TimelineFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedType: NormalizedEventType | "all";
  onTypeChange: (value: NormalizedEventType | "all") => void;
  sortOrder: "asc" | "desc";
  onToggleSort: () => void;
  allExpanded: boolean;
  onToggleExpandAll: () => void;
  totalCount: number;
  filteredCount: number;
}

export function TimelineFilters({
  searchQuery,
  onSearchChange,
  selectedType,
  onTypeChange,
  sortOrder,
  onToggleSort,
  allExpanded,
  onToggleExpandAll,
  totalCount,
  filteredCount,
}: TimelineFiltersProps) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events or screens..."
            className="h-8 bg-white pl-8 pr-7 text-xs rounded-lg border-slate-200"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Select
          value={selectedType}
          onValueChange={(v) => onTypeChange(v as NormalizedEventType | "all")}
        >
          <SelectTrigger className="h-8 w-40 bg-white text-xs rounded-lg border-slate-200">
            <SelectValue placeholder="All events" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All event types</SelectItem>
            {ALL_EVENT_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="hidden md:inline mr-1">
          {filteredCount} / {totalCount}
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleSort}
          className="h-8 bg-white text-xs rounded-lg border-slate-200"
        >
          <ArrowUpDown className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
          {sortOrder === "asc" ? "Oldest first" : "Newest first"}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleExpandAll}
          className="h-8 bg-white text-xs rounded-lg border-slate-200"
        >
          {allExpanded ? (
            <>
              <ChevronsDownUp className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
              Collapse
            </>
          ) : (
            <>
              <ChevronsUpDown className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
              Expand all
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
