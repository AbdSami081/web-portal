"use client";

import { useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { findCustomizableDocument } from "@/lib/config/uiCustomization/documentCatalog";

export default function TemplateLayoutRedirectPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const code = String(params?.code ?? "");
  const docKey = searchParams.get("doc") ?? "";

  useEffect(() => {
    const document = findCustomizableDocument(docKey);
    if (!document) {
      router.replace(`/dashboard/ui-customization/templates/${encodeURIComponent(code)}`);
      return;
    }
    const query = new URLSearchParams({ uicEdit: "1", uicTemplate: code });
    router.replace(`${document.url}?${query.toString()}`);
  }, [code, docKey, router]);

  return null;
}
