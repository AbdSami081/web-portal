"use client";

import { ui } from "@/lib/ui/classes";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";
import { DraftSubmitChoice, getLastDraftChoice, setLastDraftChoice } from "@/lib/draft/draftPreference";

interface DraftSplitButtonProps {
  docTypeKey: string;
  disabled?: boolean;
  isSaving?: boolean;
  onSaveDraft: (choice: DraftSubmitChoice) => void;
}

export function DraftSplitButton({ docTypeKey, disabled, isSaving, onSaveDraft }: DraftSplitButtonProps) {
  const [lastChoice, setLastChoice] = useState<DraftSubmitChoice>(() => getLastDraftChoice(docTypeKey));

  const choose = (choice: DraftSubmitChoice) => {
    setLastDraftChoice(docTypeKey, choice);
    setLastChoice(choice);
    onSaveDraft(choice);
  };

  const primaryLabel = lastChoice === "view" ? "Add Draft & View" : "Add Draft & New";

  return (
    <ButtonGroup>
      <Button
        type="button"
        disabled={disabled}
        onClick={() => choose(lastChoice)}
        className={`min-w-[130px] ${ui.btnAccent}`}
      >
        {isSaving ? "Saving..." : primaryLabel}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" disabled={disabled} className={`px-2 ${ui.btnAccent}`} aria-label="More draft options">
            <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => choose("new")}>Add Draft & New</DropdownMenuItem>
          <DropdownMenuItem onClick={() => choose("view")}>Add Draft & View</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  );
}
