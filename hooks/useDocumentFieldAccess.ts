"use client";

import { useEffect } from "react";

import { getAllFields } from "@/api+/sap/administration/administrationService";
import {
  allowedFieldNames,
  readFieldAccessCache,
  writeFieldAccessCache,
} from "@/lib/field-access/fieldAccessState";
import { findMenuItemByPath, resolveFieldAuthDocType } from "@/lib/menu-data";
import { getMenuInfoByObjectCode } from "@/lib/menu-lookup";

export function useDocumentFieldAccess(
  userCode: string | undefined,
  pathname: string,
  fallbackDocType: string | number,
  setFieldAccess: (fields: string[]) => void
) {
  useEffect(() => {
    const code = userCode?.trim();
    if (!code) return;

    let cancelled = false;
    const menuItem = findMenuItemByPath(pathname);
    // A draft-link page (e.g. /dashboard/inventory/draft) loads whichever doc type the
    // draft turns out to be, so its own URL never matches a menu leaf. Some SAP object
    // codes are shared between an Inventory entry and a Production one (59: Good
    // Receipt/Receipt From Production, 60: Good Issue/Issue For Production) - without
    // resolving that ambiguity this fell back to the raw numeric code, a different key
    // than the one the direct page resolves to, so Field-User Access (keyed by the
    // direct page's menu id) came back empty and whole columns silently disappeared.
    const resolvedMenuItem = menuItem
      ? undefined
      : (() => {
          const isProductionLinked = pathname.startsWith("/dashboard/production/");
          const info = getMenuInfoByObjectCode(fallbackDocType, { isProductionLinked });
          return info ? findMenuItemByPath(info.url) : undefined;
        })();
    const docType = menuItem
      ? resolveFieldAuthDocType(menuItem)
      : resolvedMenuItem
        ? resolveFieldAuthDocType(resolvedMenuItem)
        : String(fallbackDocType);
    const cached = readFieldAccessCache(code, docType);
    setFieldAccess(cached ?? []);

    const loadAccess = async () => {
      try {
        const fields = await getAllFields(code, docType);
        if (cancelled) return;
        const allowed = allowedFieldNames(fields);
        writeFieldAccessCache(code, docType, allowed);
        setFieldAccess(allowed);
      } catch (error) {
        console.error("Failed to load field access:", error);
      }
    };

    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, [userCode, pathname, fallbackDocType, setFieldAccess]);
}
