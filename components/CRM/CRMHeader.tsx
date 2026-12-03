import type { ReactNode } from "react";

type CRMHeaderProps = {
  title: string;
  actions?: ReactNode;
};

export function CRMHeader({ title, actions }: CRMHeaderProps) {
  return (
    <>
      <header className="border-b bg-muted px-6 py-3">
        <h1 className="text-xl font-semibold">{title}</h1>
      </header>
      {actions && (
        <div className="flex items-center justify-end gap-2 bg-white px-6 py-2">
          {actions}
        </div>
      )}
    </>
  );
}
