import { useRef, useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { ChevronsUpDown, Loader2, Printer, Search, Settings2, X } from "lucide-react";
import { searchParameterValues, searchParameterRows, ReportParameterRow } from "@/api+/sap/reporting/reportingService";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ReportParameterModalProps {
  open: boolean;
  onClose: () => void;
  selectedReport: any;
  database?: string;
  paramValues: Record<string, any>;
  setParamValues: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  generating: boolean;
  onSubmit: () => void;
}

interface ParamValueOption {
  Value: string;
  Description?: string;
}

const PAGE_SIZE = 20;

function SearchableParamDropdown({
  paramName,
  initialValues,
  filePath,
  database,
  value,
  onChange,
}: {
  paramName: string;
  initialValues: ParamValueOption[];
  filePath: string;
  database?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ParamValueOption[]>(initialValues);
  const [offset, setOffset] = useState(initialValues.length);
  const [hasMore, setHasMore] = useState(initialValues.length >= PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selected = items.find((v) => v.Value === value);

  const runSearch = async (searchText: string) => {
    if (!filePath) return;
    setLoading(true);
    try {
      const result = await searchParameterValues(filePath, paramName, database, searchText, 0, PAGE_SIZE);
      setItems(result.values || []);
      setOffset((result.values || []).length);
      setHasMore(result.hasMore);
    } catch {
      // Leave whatever was already showing rather than clearing it on a failed search.
    } finally {
      setLoading(false);
    }
  };

  const handleQueryChange = (text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(text), 300);
  };

  const loadMore = async () => {
    if (!filePath) return;
    setLoading(true);
    try {
      const result = await searchParameterValues(filePath, paramName, database, query, offset, PAGE_SIZE);
      const fresh = result.values || [];
      setItems((prev) => [...prev, ...fresh]);
      setOffset((prev) => prev + fresh.length);
      setHasMore(result.hasMore);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          className="w-full justify-between h-10 text-sm font-normal border-slate-300 text-slate-700"
        >
          <span className="truncate">
            {selected ? selected.Description || selected.Value : value || "Select a value"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[420px] max-w-[90vw] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search..."
            value={query}
            onValueChange={handleQueryChange}
          />
          <CommandList>
            {!loading && items.length === 0 && (
              <CommandEmpty>No results found.</CommandEmpty>
            )}
            {items.map((v, idx) => (
              <CommandItem
                key={`${v.Value}-${idx}`}
                value={v.Value}
                onSelect={() => {
                  onChange(v.Value);
                  setOpen(false);
                }}
              >
                {v.Description || v.Value}
              </CommandItem>
            ))}
            {hasMore && (
              <div className="p-1 border-t">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs text-blue-600 hover:bg-blue-50"
                  disabled={loading}
                  onClick={loadMore}
                >
                  {loading && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
                  Next
                </Button>
              </div>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// Magnifier-triggered full-row picker for an IsMultiColumn parameter (CrystalReportService's
// "@Select * From Table" resolver — no named column, so collapsing to one column would
// often be a bare numeric key with no human-readable label attached). Opens a modal
// showing every column of the source table, search + "Next" paginated the same way
// SearchableParamDropdown does, and selects the row's keyColumn value on click.
function SearchableParamTableModal({
  paramName,
  filePath,
  database,
  value,
  onChange,
}: {
  paramName: string;
  filePath: string;
  database?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [keyColumn, setKeyColumn] = useState("");
  const [rows, setRows] = useState<ReportParameterRow[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = async (searchText: string) => {
    if (!filePath) return;
    setLoading(true);
    try {
      const result = await searchParameterRows(filePath, paramName, database, searchText, 0, PAGE_SIZE);
      setColumns(result.columns || []);
      setKeyColumn(result.keyColumn || (result.columns || [])[0] || "");
      setRows(result.rows || []);
      setOffset((result.rows || []).length);
      setHasMore(result.hasMore);
    } catch {
      // Leave whatever was already showing rather than clearing it on a failed search.
    } finally {
      setLoading(false);
    }
  };

  const handleQueryChange = (text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(text), 300);
  };

  const loadMore = async () => {
    if (!filePath) return;
    setLoading(true);
    try {
      const result = await searchParameterRows(filePath, paramName, database, query, offset, PAGE_SIZE);
      const fresh = result.rows || [];
      setRows((prev) => [...prev, ...fresh]);
      setOffset((prev) => prev + fresh.length);
      setHasMore(result.hasMore);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && columns.length === 0 && !loading) {
      runSearch("");
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-between h-10 text-sm font-normal border-slate-300 text-slate-700"
        onClick={() => handleOpenChange(true)}
      >
        <span className="truncate">{value || "Select a value"}</span>
        <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base">Select a value</DialogTitle>
          </DialogHeader>

          <Input
            placeholder="Search..."
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            className="shrink-0"
          />

          <div className="flex-1 min-h-0 overflow-auto border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((col) => (
                    <TableHead key={col} className="whitespace-nowrap text-xs">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && !loading && (
                  <TableRow>
                    <TableCell colSpan={columns.length || 1} className="text-center text-sm text-zinc-400 h-20">
                      No records found.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((row, idx) => (
                  <TableRow
                    key={idx}
                    className="cursor-pointer hover:bg-zinc-50"
                    onClick={() => {
                      onChange(String(row[keyColumn] ?? ""));
                      setOpen(false);
                    }}
                  >
                    {columns.map((col) => (
                      <TableCell key={col} className="whitespace-nowrap text-xs py-2">
                        {row[col] ?? ""}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {hasMore && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-xs text-blue-600 hover:bg-blue-50 shrink-0"
              disabled={loading}
              onClick={loadMore}
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
              Next
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const ReportParameterModal = ({
  open,
  onClose,
  selectedReport,
  database,
  paramValues,
  setParamValues,
  generating,
  onSubmit,
}: ReportParameterModalProps) => {
  const filePath = selectedReport?.U_FilePath && selectedReport?.U_ActualFileName
    ? `${selectedReport.U_FilePath}\\${selectedReport.U_ActualFileName}`
    : "";

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-hidden flex flex-col p-0 rounded-lg shadow-2xl border border-slate-300">

        <div className="p-6 border-b border-slate-200 bg-slate-50/80">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-blue-600" />
              Report Parameters
            </DialogTitle>

            <DialogDescription className="text-slate-600 text-xs mt-1">
              Fill in the required parameters for{" "}
              <span className="font-bold text-slate-800">
                {selectedReport?.U_FileName}
              </span>
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-white space-y-5">
          {selectedReport?.Parameters?.map((param: any, idx: number) => {
            const validValues = (param.U_ParamValues || []).filter(
              (v: any) => v?.Value !== undefined && v?.Value !== null && String(v.Value).trim() !== ""
            );

            return (
            <div key={idx} className="space-y-2">

              <Label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                {param.U_PromptText || param.U_ParamName}

                {param.U_IsOptional === "Y" ? (
                  <span className="text-[9px] font-semibold text-slate-400 normal-case tracking-normal">(optional)</span>
                ) : (
                  <span className="text-red-500 normal-case">*</span>
                )}

                <span className="text-[9px] font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded normal-case tracking-normal">
                  {param.U_ParamType}
                </span>
              </Label>

              {param.U_ComponentType === "Dropdown" && param.Searchable && param.U_IsMultiColumn ? (
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <SearchableParamTableModal
                      paramName={param.U_ParamName}
                      filePath={filePath}
                      database={database}
                      value={paramValues[param.U_ParamName] || ""}
                      onChange={(value) =>
                        setParamValues((prev) => ({
                          ...prev,
                          [param.U_ParamName]: value,
                        }))
                      }
                    />
                  </div>
                  {paramValues[param.U_ParamName] && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0 text-slate-400 hover:text-red-500 hover:bg-red-50"
                      onClick={() => setParamValues((prev) => ({ ...prev, [param.U_ParamName]: "" }))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : param.U_ComponentType === "Dropdown" && param.Searchable ? (
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <SearchableParamDropdown
                      paramName={param.U_ParamName}
                      initialValues={validValues}
                      filePath={filePath}
                      database={database}
                      value={paramValues[param.U_ParamName] || ""}
                      onChange={(value) =>
                        setParamValues((prev) => ({
                          ...prev,
                          [param.U_ParamName]: value,
                        }))
                      }
                    />
                  </div>
                  {paramValues[param.U_ParamName] && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0 text-slate-400 hover:text-red-500 hover:bg-red-50"
                      onClick={() => setParamValues((prev) => ({ ...prev, [param.U_ParamName]: "" }))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : param.U_ComponentType === "Dropdown" && validValues.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Select
                    value={paramValues[param.U_ParamName] || ""}
                    onValueChange={(value) =>
                      setParamValues((prev) => ({
                        ...prev,
                        [param.U_ParamName]: value,
                      }))
                    }
                  >
                    <SelectTrigger className="h-10 text-sm border-slate-300 focus:ring-blue-500 focus:border-blue-500">
                      <SelectValue placeholder={`Select ${param.U_PromptText || param.U_ParamName}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {validValues.map((v: any, vIdx: number) => (
                        <SelectItem key={vIdx} value={v.Value}>
                          {v.Description || v.Value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {paramValues[param.U_ParamName] && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0 text-slate-400 hover:text-red-500 hover:bg-red-50"
                      onClick={() => setParamValues((prev) => ({ ...prev, [param.U_ParamName]: "" }))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : param.U_ComponentType === "Date" ? (
                <Input
                  type="date"
                  value={paramValues[param.U_ParamName] || ""}
                  onChange={(e) =>
                    setParamValues((prev) => ({
                      ...prev,
                      [param.U_ParamName]: e.target.value,
                    }))
                  }
                  className="h-10 text-sm border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                />
              ) : (
                <Input
                  type={
                    param.U_ParamType?.toLowerCase().includes("number")
                      ? "number"
                      : "text"
                  }
                  placeholder={`Enter ${param.U_PromptText || param.U_ParamName}`}
                  value={paramValues[param.U_ParamName] || ""}
                  onChange={(e) =>
                    setParamValues((prev) => ({
                      ...prev,
                      [param.U_ParamName]: e.target.value,
                    }))
                  }
                  className="h-10 text-sm border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                />
              )}
            </div>
            );
          })}
        </div>

        <DialogFooter className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">

          <Button
            variant="ghost"
            onClick={onClose}
            className="px-5 font-bold text-slate-600 hover:bg-slate-200"
          >
            Cancel
          </Button>

          <Button
            onClick={onSubmit}
            disabled={generating}
            className="px-6 bg-slate-900 hover:bg-black text-white font-bold shadow-md transition-all active:scale-95"
          >
            {generating ? (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Printer className="h-4 w-4" />
                Generate Report
              </div>
            )}
          </Button>

        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ReportParameterModal;
