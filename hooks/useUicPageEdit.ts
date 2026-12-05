"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getUicTemplate } from "@/api+/sap/uiCustomization/uiCustomizationService";
import { uicDocumentKey } from "@/lib/config/uiCustomization/documentCatalog";

export function useUicPageEdit(docType: string | number) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const templateCode = searchParams.get("uicTemplate");
  const enabled = searchParams.get("uicEdit") === "1" && !!templateCode;
  const objType = uicDocumentKey(pathname || "", docType);
  const [templateName, setTemplateName] = useState("");

  useEffect(() => {
    if (!enabled || !templateCode) return;
    void getUicTemplate(templateCode)
      .then((template) => setTemplateName(template?.Descr ?? templateCode))
      .catch(() => setTemplateName(templateCode));
  }, [enabled, templateCode]);

  const exit = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("uicEdit");
    nextParams.delete("uicTemplate");
    const query = nextParams.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  return { enabled, templateCode, templateName, objType, exit };
}
