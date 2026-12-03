import type { ReactNode } from "react";
import { CRMHeader } from "@/components/CRM/CRMHeader";
import { HeaderActionPortal } from "@/components/header-portal";
import HeaderActions from "@/components/Custom/HeaderAction";

type CRMDocumentLayoutProps = {
  title: string;
  actions?: ReactNode;
  defaultValues: any;
  reset: (values: any) => void;
  children: ReactNode;
};

export function CRMDocumentLayout({ title, actions, defaultValues, reset, children }: CRMDocumentLayoutProps) {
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
      <CRMHeader title={title} actions={actions} />
      {children}
    </main>
  );
}
