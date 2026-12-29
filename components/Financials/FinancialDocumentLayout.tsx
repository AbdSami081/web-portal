"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { UDFLayout } from "@/components/shared/UDFSheet";
import { useUDFStore } from "@/stores/useUDFStore";
import { HeaderActionPortal } from "@/components/header-portal";
import HeaderActions from "@/components/Custom/HeaderAction";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { useAuth } from "@/context/authContext";
import { FinancialHeader } from "@/components/Financials/FinancialHeader";
import { UicConfigProvider } from "@/hooks/useDocumentTemplate";
import { UicEditOverlay } from "@/components/ui-customization/UicEditOverlay";
import { useUicPageEdit } from "@/hooks/useUicPageEdit";
import { FINANCIAL_JOURNAL_HEADER_FIELDS } from "@/lib/config/documentFieldsConfig";

const FINANCIAL_FIELD_LABELS: Record<string, string> = Object.fromEntries(
  FINANCIAL_JOURNAL_HEADER_FIELDS.map((f) => [f.key, f.title])
);

const FINANCIAL_EDIT_ORDER: Record<string, number> = Object.fromEntries(
  Object.keys(FINANCIAL_FIELD_LABELS).map((key, index) => [key, (index + 1) * 10])
);

type FinancialDocumentLayoutProps = {
  title: string;
  docType: number;
  docEntry: number;
  actions?: ReactNode;
  onNewDocument: () => void;
  setFieldAccess: (fields: string[]) => void;
  fieldAccess?: string[];
  udfValues?: Record<string, unknown>;
  onUdfsChange?: (values: Record<string, unknown>) => void;
  children: ReactNode;
};

export function FinancialDocumentLayout(props: FinancialDocumentLayoutProps) {
  return (
    <UicConfigProvider objType={props.docType}>
      <FinancialDocumentLayoutInner {...props} />
    </UicConfigProvider>
  );
}

function FinancialDocumentLayoutInner({
  title,
  docType,
  docEntry,
  actions,
  onNewDocument,
  setFieldAccess,
  fieldAccess,
  udfValues,
  onUdfsChange,
  children,
}: FinancialDocumentLayoutProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { allowedActions, menuId } = useDocumentRights(docType);
  useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);
  const uicEdit = useUicPageEdit(docType);

  const fetchUdfDefinitions = useUDFStore((s) => s.fetchDefinitions);
  useEffect(() => {
    void fetchUdfDefinitions(docType, false, pathname);
  }, [docType, pathname, fetchUdfDefinitions]);

  return (
    <main className="min-h-full bg-canvas">
      <HeaderActionPortal>
        <HeaderActions
          DocEntry={docEntry}
          objectCode={docType}
          reset={onNewDocument}
          defaultValues={{}}
          resetStore={onNewDocument}
          allowedActions={allowedActions}
          menuId={menuId ?? undefined}
        />
      </HeaderActionPortal>
      <FieldNameInspector allowedActions={allowedActions} />
      <UicEditOverlay
        enabled={uicEdit.enabled}
        templateName={uicEdit.templateName}
        tmplCode={uicEdit.templateCode}
        objType={uicEdit.objType}
        defaultOrder={FINANCIAL_EDIT_ORDER}
        fieldLabels={FINANCIAL_FIELD_LABELS}
        onExit={uicEdit.exit}
      >
        <FinancialHeader title={title} actions={actions} />
        {children}
        {udfValues && (
          <FinancialUdfSheet
            docType={docType}
            fieldAccess={fieldAccess}
            values={udfValues}
            onChange={onUdfsChange}
          />
        )}
      </UicEditOverlay>
    </main>
  );
}

function FinancialUdfSheet({
  docType,
  fieldAccess,
  values,
  onChange,
}: {
  docType: number;
  fieldAccess?: string[];
  values: Record<string, unknown>;
  onChange?: (values: Record<string, unknown>) => void;
}) {
  const methods = useForm<Record<string, unknown>>({ defaultValues: values });

  const [seededValues, setSeededValues] = useState(values);
  const lastSyncedRef = useRef(JSON.stringify(values));

  useEffect(() => {
    const incoming = JSON.stringify(values);
    if (incoming === lastSyncedRef.current) return;
    lastSyncedRef.current = incoming;
    setSeededValues(values);
  }, [values]);

  useEffect(() => {
    if (!onChange) return;
    const subscription = methods.watch((formValues) => {
      const next = Object.fromEntries(
        Object.entries(formValues ?? {}).filter(([key]) => key.startsWith("U_"))
      );
      const serialized = JSON.stringify(next);
      if (serialized === lastSyncedRef.current) return;
      lastSyncedRef.current = serialized;
      onChange(next);
    });
    return () => subscription.unsubscribe();
  }, [methods, onChange]);

  return (
    <FormProvider {...methods}>
      <UDFLayout docType={docType} values={seededValues} allowedFields={fieldAccess} />
    </FormProvider>
  );
}
