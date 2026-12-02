"use client";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

interface WithholdingTaxMenuProps {
  children: React.ReactElement;
  enabled: boolean;
  onOpenTable: () => void;
}

export function WithholdingTaxMenu({ children, enabled, onOpenTable }: WithholdingTaxMenuProps) {
  if (!enabled) return children;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onSelect={() => {
            // Radix closes the context menu asynchronously on select; opening a Dialog
            // synchronously in the same event races with that teardown and the Dialog
            // can fail to open. Deferring to the next tick avoids the race.
            setTimeout(onOpenTable, 0);
          }}
        >
          Withholding Tax
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
