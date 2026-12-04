  import { List, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type BankingRecordActionsProps = {
  value: string;
  onValueChange: (value: string) => void;
  onSearch: () => void;
  onOpenList: () => void;
  placeholder?: string;
};

export function BankingRecordActions({
  value,
  onValueChange,
  onSearch,
  onOpenList,
  placeholder = "Search By Code",
}: BankingRecordActionsProps) {
  return (
    <>
      <Input
        type="text"
        placeholder={placeholder}
        className="h-8 w-38"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          
          if (event.key === "Enter") {
            event.preventDefault();
            onSearch();
          }
        }}
      />
      <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={onSearch}>
        <Search className="h-5 w-5" />
      </Button>
      <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={onOpenList}>
        <List className="h-5 w-5" />
      </Button>
    </>
  );
}
