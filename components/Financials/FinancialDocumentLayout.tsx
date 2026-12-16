import type { ReactNode } from "react";
import { HeaderActionPortal } from "@/components/header-portal";
import HeaderActions from "@/components/Custom/HeaderAction";
import { FinancialHeader } from "@/components/Financials/FinancialHeader";

type FinancialDocumentLayoutProps = {
  title: string;
  actions?: ReactNode;
  defaultValues: unknown;
  reset: (values: any) => void;
  children: ReactNode;
};

export function FinancialDocumentLayout({
  title,
  actions,
  defaultValues,
  reset,
  children,
}: FinancialDocumentLayoutProps) {
  return (
    <main className="min-h-full bg-white">
      <HeaderActionPortal>
        <HeaderActions
          DocEntry={0}
          objectCode={-1}
          reset={reset}
          defaultValues={defaultValues}
          resetStore={() => {}}
          allowedActions={["Print", "RelationshipMap", "FMS", "FieldInspector"]}
        />
      </HeaderActionPortal>
      <FinancialHeader title={title} actions={actions} />
      {children}
    </main>
  );
}
