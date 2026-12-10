"use client";

import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { resolveUicConfig } from "@/api+/sap/uiCustomization/uiCustomizationService";
import { uicDocumentKey } from "@/lib/config/uiCustomization/documentCatalog";
import { DEFAULT_UIC_GAPS, parseFieldSpacing, UIC_LAYOUT_KEY, UicVAlign } from "@/lib/config/uiCustomization/fieldSpacing";
import { UicFieldPosition, UicResolvedConfig } from "@/types/uiCustomization.type";
import { clientSettings, isBranchFieldKey } from "@/lib/config/Client/clientSettings";

interface UicConfigContextValue {
  positionsByKey: Record<string, UicFieldPosition>;
  mandatoryKeys: string[];
  loaded: boolean;
  hasLayout: boolean;
  layoutColumns: 2 | 3;
}

const EMPTY_CONTEXT: UicConfigContextValue = {
  positionsByKey: {},
  mandatoryKeys: [],
  loaded: false,
  hasLayout: false,
  layoutColumns: 2,
};

const UicConfigContext = createContext<UicConfigContextValue>(EMPTY_CONTEXT);

export function UicConfigProvider({ objType, children }: { objType: string | number; children: ReactNode }) {
  const pathname = usePathname();
  const [positionsByKey, setPositionsByKey] = useState<Record<string, UicFieldPosition>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setPositionsByKey({});
    setLoaded(false);

    const load = async () => {
      try {
        const documentKey = uicDocumentKey(pathname || "", objType);
        let config: UicResolvedConfig = { Source: "none", TemplateCode: null, FieldPositions: [] };
        try {
          config = await resolveUicConfig(documentKey);
        } catch {
          config = { Source: "none", TemplateCode: null, FieldPositions: [] };
        }
        if (!isMounted) return;
        const usable = (config.Source === "assigned" || config.Source === "default") && !!config.TemplateCode;
        const incoming = usable ? config.FieldPositions ?? [] : [];
        const map: Record<string, UicFieldPosition> = {};
        for (const position of incoming) {
          if (!position.FieldKey || position.FieldKey === UIC_LAYOUT_KEY) {
            if (position.FieldKey === UIC_LAYOUT_KEY) map[position.FieldKey] = position;
            continue;
          }
          map[position.FieldKey] = position;
        }
        if (!Object.keys(map).some((key) => key !== UIC_LAYOUT_KEY)) {
          setPositionsByKey({});
          return;
        }
        const saved = Object.values(map).filter((position) => position.FieldKey !== UIC_LAYOUT_KEY);
        const legacy = saved.length > 0 && saved.every((position) => (position.Alignment || "Left") === "Left" && position.SeqNo % 10 === 0);
        if (legacy) {
          saved
            .sort((a, b) => a.SeqNo - b.SeqNo)
            .forEach((position, index) => {
              map[position.FieldKey] = {
                ...position,
                SeqNo: Math.floor(index / 2) + 1,
                Alignment: index % 2 === 0 ? "Left" : "Right",
                ColSpan: 1,
              };
            });
        }
        setPositionsByKey(map);
      } catch {
        if (isMounted) setPositionsByKey({});
      } finally {
        if (isMounted) setLoaded(true);
      }
    };

    void load();
    return () => {
      isMounted = false;
    };
  }, [objType, pathname]);

  const mandatoryKeys = useMemo(() => [] as string[], []);
  const hasLayout = Object.keys(positionsByKey).some((key) => key !== UIC_LAYOUT_KEY);
  const layoutColumns: 2 | 3 = Object.values(positionsByKey).some((position) => position.FieldKey !== UIC_LAYOUT_KEY && position.Alignment === "Center") ? 3 : 2;

  return (
    <UicConfigContext.Provider value={{ positionsByKey, mandatoryKeys, loaded, hasLayout, layoutColumns }}>
      {children}
    </UicConfigContext.Provider>
  );
}

export function useUicConfig() {
  const { positionsByKey, mandatoryKeys, loaded, hasLayout, layoutColumns } = useContext(UicConfigContext);

  const isFieldVisible = (fieldKey: string) =>
    clientSettings.branchEnabled || !isBranchFieldKey(fieldKey);
  const hasFieldPosition = (fieldKey: string) => !!positionsByKey[fieldKey];

  const getFieldCaption = (_fieldKey: string, fallback: string) => fallback;

  const isFieldMandatory = (_fieldKey: string) => false;

  const getFieldOrder = (fieldKey: string, fallback: number) => {
    const position = positionsByKey[fieldKey];
    return position ? position.SeqNo : fallback;
  };

  const getFieldColSpan = (fieldKey: string, fallback: 1 | 2 = 1): 1 | 2 => {
    const position = positionsByKey[fieldKey];
    if (!position) return fallback;
    return position.ColSpan === 2 ? 2 : 1;
  };

  const getFieldAlignment = (fieldKey: string, fallback: "Left" | "Center" | "Right" = "Left") => {
    const position = positionsByKey[fieldKey];
    return position?.Alignment ?? fallback;
  };

  const getFieldSpace = (fieldKey: string) => parseFieldSpacing(positionsByKey[fieldKey]?.Caption).spaceBefore;

  const getFieldVAlign = (fieldKey: string): UicVAlign => parseFieldSpacing(positionsByKey[fieldKey]?.Caption).vAlign;

  // A UDF's saved Zone ("Header"/"Footer") - which section's "Add to Header"/"Add to
  // Footer"-placed UDF loop should treat it as placed. Defaults to "Header" since
  // every row saved before this existed was always written with Zone "Header".
  const getFieldZone = (fieldKey: string): "Header" | "Footer" =>
    positionsByKey[fieldKey]?.Zone === "Footer" ? "Footer" : "Header";

  const layoutRow = positionsByKey[UIC_LAYOUT_KEY];
  const gaps = {
    x: layoutRow && layoutRow.ColSpan > 0 ? Math.min(48, layoutRow.ColSpan) : DEFAULT_UIC_GAPS.x,
    y: layoutRow ? Math.max(0, Math.min(48, layoutRow.SeqNo)) : DEFAULT_UIC_GAPS.y,
  };

  return {
    isFieldVisible,
    hasFieldPosition,
    getFieldCaption,
    isFieldMandatory,
    getFieldOrder,
    getFieldColSpan,
    getFieldAlignment,
    getFieldSpace,
    getFieldVAlign,
    getFieldZone,
    gaps,
    mandatoryKeys,
    loaded,
    hasLayout,
    layoutColumns,
  };
}

export function validateTemplateMandatoryFields(
  mandatoryKeys: string[],
  formValues: Record<string, unknown>,
  fieldLabels: Record<string, string>
): string[] {
  return mandatoryKeys
    .filter((key) => clientSettings.branchEnabled || !isBranchFieldKey(key))
    .filter((key) => {
      const value = formValues[key];
      return value === undefined || value === null || value === "";
    })
    .map((key) => fieldLabels[key] ?? key);
}
