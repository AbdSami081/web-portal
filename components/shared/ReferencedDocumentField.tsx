"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useFormContext } from "react-hook-form";

import { getDocumentReferences, getDocumentsReferencingThis } from "@/api+/sap/common/referencedDocumentService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { UicFieldGrid, UicFieldSlot } from "@/components/ui-customization/UicFieldSlot";
import { AppLabel } from "@/components/Custom/AppLabel";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { isReferencedDocumentPage } from "@/lib/config/referencedDocuments";
import { useReferencedDocuments } from "@/stores/useReferencedDocuments";
import { DocumentReference } from "@/types/documentReference.type";
import { ReferenceInformationDialog } from "./ReferenceInformationDialog";

const FIELD_KEY = "ReferencedDocument";

interface ReferencedDocumentFieldProps {
  docType: number;
  disabled?: boolean;
  fieldAccess?: string[];
}

export function ReferencedDocumentField({ docType, disabled, fieldAccess = [] }: ReferencedDocumentFieldProps) {
  const pathname = usePathname();
  const { watch } = useFormContext();
  const docEntry = Number(watch("DocEntry") || watch("AbsoluteEntry") || 0);
  const editingLayout = useUicEditContext().enabled;
  const allowed =
    editingLayout ||
    (fieldAccess.includes(FIELD_KEY) && getFieldSettings(docType, "headerFieds", FIELD_KEY).visible !== false);
  const supported = isReferencedDocumentPage(pathname);
  const visible = supported && allowed;
  const [open, setOpen] = useState(false);
  const [references, setReferences] = useState<DocumentReference[]>([]);
  const [referencedBy, setReferencedBy] = useState<DocumentReference[]>([]);
  const bind = useReferencedDocuments((state) => state.bind);
  const unbind = useReferencedDocuments((state) => state.unbind);
  const replace = useReferencedDocuments((state) => state.replace);

  useEffect(() => {
    if (!visible) {
      unbind();
      return;
    }
    bind();
    return () => unbind();
  }, [visible, bind, unbind]);

  useEffect(() => {
    if (!visible) return;
    if (!docEntry) {
      setReferences([]);
      setReferencedBy([]);
      replace([], false);
      return;
    }
    let cancelled = false;
    Promise.all([
      getDocumentReferences(docType, docEntry),
      getDocumentsReferencingThis(docType, docEntry),
    ]).then(([to, by]) => {
      if (cancelled) return;
      setReferences(to);
      setReferencedBy(by);
      replace(to, true);
    }).catch(() => {
      if (!cancelled) replace([], false);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, docType, docEntry, replace]);

  if (!visible) return null;

  const summary = references.length === 0
    ? ""
    : references.map((row) => row.RefDocNum || row.RefDocEntry).filter(Boolean).join(", ");

  return (
    <UicFieldGrid variant="stack" className="w-full max-w-xl">
      <UicFieldSlot fieldKey={FIELD_KEY} defaultOrder={900}>
        <div className="flex items-center gap-3" data-fms-field={FIELD_KEY}>
          <AppLabel className="w-40 shrink-0">Referenced Document</AppLabel>
          <Input value={summary} readOnly className="h-8" placeholder="No referenced document" />
          <Button type="button" variant="outline" className="h-8 px-3" onClick={() => setOpen(true)}>
            ...
          </Button>
        </div>
      </UicFieldSlot>
      <ReferenceInformationDialog
        open={open}
        onOpenChange={setOpen}
        references={references}
        referencedBy={referencedBy}
        disabled={disabled}
        onUpdate={(next) => {
          setReferences(next);
          replace(next, true);
        }}
      />
    </UicFieldGrid>
  );
}
