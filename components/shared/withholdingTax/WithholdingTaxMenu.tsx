"use client";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Ban, Lock } from "lucide-react";

interface WithholdingTaxMenuProps {
  children: React.ReactElement;
  enabled: boolean;
  onOpenTable: () => void;
  onCloseDocument?: () => void;
  onCancelDocument?: () => void;
  closeDisabled?: boolean;
  cancelDisabled?: boolean;
}

export function WithholdingTaxMenu({
  children,
  enabled,
  onOpenTable,
  onCloseDocument,
  onCancelDocument,
  closeDisabled,
  cancelDisabled,
}: WithholdingTaxMenuProps) {
  const hasDocumentActions = Boolean(onCloseDocument || onCancelDocument);
  if (!enabled && !hasDocumentActions) return children;

  // Radix closes the context menu asynchronously on select; opening a Dialog
  // synchronously in the same event races with that teardown and the Dialog
  // can fail to open. Deferring to the next tick avoids the race.
  const defer = (action?: () => void) => () => {
    if (action) setTimeout(action, 0);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {enabled && (
          <ContextMenuItem onSelect={defer(onOpenTable)}>Withholding Tax</ContextMenuItem>
        )}
        {enabled && hasDocumentActions && <ContextMenuSeparator />}
        {onCloseDocument && (
          <ContextMenuItem disabled={closeDisabled} onSelect={defer(onCloseDocument)}>
            <Lock className="size-4" /> Close document
          </ContextMenuItem>
        )}
        {onCancelDocument && (
          <ContextMenuItem disabled={cancelDisabled} onSelect={defer(onCancelDocument)}>
            <Ban className="size-4" /> Cancel document
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
