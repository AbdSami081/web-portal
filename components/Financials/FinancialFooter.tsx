import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type FinancialFooterProps = {
  onPrimaryAction: () => void;
  onCancel: () => void;
  primaryLabel: ReactNode;
  disabled?: boolean;
};

export function FinancialFooter({
  onPrimaryAction,
  onCancel,
  primaryLabel,
  disabled = false,
}: FinancialFooterProps) {
  return (
    <footer className="mt-4 flex items-center justify-between border-t bg-white px-4 py-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={onPrimaryAction}
          disabled={disabled}
          className="h-9 min-w-[70px] px-5 font-medium"
        >
          {primaryLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={disabled}
          className="h-9 min-w-[70px] px-5 font-medium"
        >
          Cancel
        </Button>
      </div>
    </footer>
  );
}
