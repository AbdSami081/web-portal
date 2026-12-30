import { List, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FinancialRecordActionsProps = {
  value: string;
  onValueChange: (value: string) => void;
  onSearch: () => void;
  onOpenList: () => void;
  placeholder?: string;
  isSearching?: boolean;
  isListLoading?: boolean;
  searchDisabled?: boolean;
};

export function FinancialRecordActions({
  value,
  onValueChange,
  onSearch,
  onOpenList,
  placeholder = "Search By Number",
  isSearching = false,
  isListLoading = false,
  searchDisabled = false,
}: FinancialRecordActionsProps) {
  return (
    <>
      <Input
        type="text"
        placeholder={placeholder}
        className="h-8 min-w-0 flex-1"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onSearch();
          }
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={onSearch}
        disabled={searchDisabled || isSearching}
      >
        {isSearching ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <Search className="h-5 w-5" />
        )}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={onOpenList}
        disabled={isListLoading}
      >
        {isListLoading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <List className="h-5 w-5" />
        )}
      </Button>
    </>
  );
}
