"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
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
  children,
}: FinancialDocumentLayoutProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { allowedActions, menuId } = useDocumentRights(docType);
  useDocumentFieldAccess(user?.empId, pathname, docType, setFieldAccess);
  const uicEdit = useUicPageEdit(docType);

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
      </UicEditOverlay>
    </main>
  );
}
