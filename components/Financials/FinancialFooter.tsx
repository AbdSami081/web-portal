import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type FinancialFooterProps = {
  onPrimaryAction: () => void;
  primaryLabel: ReactNode;
  disabled?: boolean;
  onSecondaryAction?: () => void;
  secondaryLabel?: ReactNode;
};

export function FinancialFooter({
  onPrimaryAction,
  primaryLabel,
  disabled = false,
  onSecondaryAction,
  secondaryLabel,
}: FinancialFooterProps) {
  return (
    <div className="border-t px-6 py-4 flex items-center justify-end bg-white shadow-md gap-4 shrink-0">
      {onSecondaryAction && (
        <div className="mr-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={onSecondaryAction}
            disabled={disabled}
            className="h-9 min-w-[100px] px-5 font-medium"
          >
            {secondaryLabel}
          </Button>
        </div>
      )}
      <Button
        type="button"
        onClick={onPrimaryAction}
        disabled={disabled}
        className="min-w-[100px]"
      >
        {primaryLabel}
      </Button>
    </div>
  );
}
