"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FilePlus2, Keyboard, Loader2, Printer, GitFork, SearchCode, TextCursorInput } from "lucide-react";
import { toast } from "sonner";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { HeaderModalAction } from "../header-modal-action";
import { KeyboardShortcutsContent } from "../keyboard-shortcuts-content";
import { useAuth } from "@/context/authContext";
import { clearDocNavParams } from "@/lib/docNavParams";
import LayoutPreviewModal from "@/modals/LayoutPreviewModal";
import FMSSetupModal from "@/modals/FMSSetupModal";
import { useRelationshipMapStore } from "@/stores/useRelationshipMapStore";
import { getMenuUrlsByObjectCode } from "@/lib/menu-lookup";
import { HEADER_ICON_BUTTON_CLASS } from "@/components/header-icon-button";

interface Props {
  DocEntry: number;
  objectCode: number; // SAP UDO Object Code e.g. DocumentType enum value
  schemaName?: string;
  reset: (values: any) => void;
  defaultValues: any;
  resetStore: () => void;
  allowedActions?: string[];
  menuId?: string;
}

// FMS Setup is not being shipped to clients yet (the feature + its backing
// @WP_FMS_CFG UDT aren't ready across deployments) - keep it fully hidden
// regardless of any per-user/per-document right, independent of canUse("FMS").
// Flip this back on (and lib/config/rightsConfig.ts's FMS entry to
// enabled: true) once it's actually ready to hand to clients.
const FMS_FEATURE_ENABLED = false;

const HeaderActions: React.FC<Props> = ({
  DocEntry,
  objectCode,
  schemaName,
  reset,
  defaultValues,
  resetStore,
  allowedActions,
  menuId,
}) => {
  const canUse = (action: string) => (allowedActions ?? []).includes(action);
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [layoutModalOpen, setLayoutModalOpen] = useState(false);
  const [fmsModalOpen, setFmsModalOpen] = useState(false);
  const { isOpen: isRelMapOpen, openMap, closeMap } = useRelationshipMapStore();

  const activeSchema = schemaName || user?.companyDB || "";
  const isProduction =
    objectCode === 202 ||
    pathname?.toLowerCase().includes("/production");

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key === "F2") {
        e.preventDefault();
        e.stopPropagation();
        if (FMS_FEATURE_ENABLED && canUse("FMS")) setFmsModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [allowedActions]);

  const handleNewDocument = () => {
    clearDocNavParams();
    const validUrls = getMenuUrlsByObjectCode(objectCode);
    if (validUrls.length > 0 && pathname && !validUrls.includes(pathname)) {
      router.push(validUrls[0]);
      return;
    }

    if (typeof window !== "undefined" && window.location.search) {
     router.replace(pathname || window.location.pathname);
    }
    reset({
      ...defaultValues,
      DocNum: 0,
      DocEntry: 0,
    } as any);
    resetStore();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyA") {
        e.preventDefault();
        handleNewDocument();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleNewDocument]);

  const handlePrintClick = () => {
    if (!canUse("Print")) return;
    if (!DocEntry || DocEntry === 0) {
      toast.warning("Please open or save a document before printing.");
      return;
    }
    setLayoutModalOpen(true);
  };

  return (
    <>
      <TooltipProvider>
        <div className="flex items-center gap-1.5">

          {/* New Document */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleNewDocument}
                className={HEADER_ICON_BUTTON_CLASS}
              >
                <FilePlus2 className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">New Document</TooltipContent>
          </Tooltip>

          {/* Print / Layout Selector */}
          {canUse("Print") && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handlePrintClick}
                  disabled={!DocEntry || DocEntry === 0}
                  className={HEADER_ICON_BUTTON_CLASS}
                >
                  <Printer className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Print Layout</TooltipContent>
            </Tooltip>
          )}

          {/* Relationship Map */}
          {!isProduction && canUse("RelationshipMap") && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    if (!canUse("RelationshipMap")) return;
                    if (isRelMapOpen) {
                      closeMap();
                    } else {
                      openMap(objectCode, DocEntry, undefined, menuId);
                    }
                  }}
                  disabled={!DocEntry || DocEntry === 0}
                  className={HEADER_ICON_BUTTON_CLASS}
                >
                  <GitFork className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {isRelMapOpen ? "Back to Document" : "Relationship Map"}
              </TooltipContent>
            </Tooltip>
          )}

          {/* FMS / User-Defined Values Setup */}
          {FMS_FEATURE_ENABLED && canUse("FMS") && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    if (!FMS_FEATURE_ENABLED || !canUse("FMS")) return;
                    setFmsModalOpen(true);
                  }}
                  className={HEADER_ICON_BUTTON_CLASS}
                >
                  <SearchCode className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">FMS Setup (Alt+Shift+F2)</TooltipContent>
            </Tooltip>
          )}

          {/* Field name inspector toggle */}
          {canUse("FieldInspector") && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    if (!canUse("FieldInspector")) return;
                    window.dispatchEvent(new CustomEvent("fms:toggle-inspector"));
                  }}
                  className={HEADER_ICON_BUTTON_CLASS}
                >
                  <TextCursorInput className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Inspect field names (Alt+Shift+I)</TooltipContent>
            </Tooltip>
          )}

        </div>
      </TooltipProvider>

      {/* Keyboard Shortcuts */}
      <HeaderModalAction
        triggerIcon={Keyboard}
        triggerTooltip="Shortcut Keys"
        modalTitle="Keyboard Shortcuts"
        modalDescription="Quick reference for available keyboard shortcuts in the portal."
      >
        <KeyboardShortcutsContent />
      </HeaderModalAction>

      {/* Layout Preview Modal */}
      <LayoutPreviewModal
        open={layoutModalOpen}
        onClose={() => setLayoutModalOpen(false)}
        objectCode={objectCode}
        docEntry={DocEntry}
        schemaName={activeSchema}
      />

      {/* FMS Setup Modal */}
      <FMSSetupModal
        open={fmsModalOpen}
        onClose={() => setFmsModalOpen(false)}
        docType={objectCode}
      />
    </>
  );
};

export default HeaderActions;