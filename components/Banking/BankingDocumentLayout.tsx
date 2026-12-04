import type { ReactNode } from "react";
import { BankingHeader } from "@/components/Banking/BankingHeader";
import { HeaderActionPortal } from "@/components/header-portal";
import HeaderActions from "@/components/Custom/HeaderAction";

type BankingDocumentLayoutProps = {
  title: string;
  actions?: ReactNode;
  defaultValues: unknown;
  reset: (values: any) => void;
  children: ReactNode;
};

export function BankingDocumentLayout({ title, actions, defaultValues, reset, children }: BankingDocumentLayoutProps) {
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
      <BankingHeader title={title} actions={actions} />
      {children}
    </main>
  );
}
