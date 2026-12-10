"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getUicFieldPositions, saveUicFieldPositions } from "@/api+/sap/uiCustomization/uiCustomizationService";
import { DEFAULT_UIC_GAPS, formatFieldSpacing, parseFieldSpacing, UIC_LAYOUT_KEY, UicGaps, UicVAlign } from "@/lib/config/uiCustomization/fieldSpacing";
import { UicFieldPosition } from "@/types/uiCustomization.type";

export interface UicEditField {
  key: string;
  order: number;
  colSpan: 1 | 2;
  caption: string;
  visible: boolean;
  mandatory: boolean;
  alignment: "Left" | "Center" | "Right";
  spaceBefore: number;
  vAlign: UicVAlign;
  // Which section a dynamically-added (UDF) field renders in - "Add to Header" vs
  // "Add to Footer" in UDFSheet.tsx. Standard/static fields already have a fixed
  // JSX location regardless of this value, so it only matters for U_-prefixed keys.
  zone: "Header" | "Footer";
}

function defaultField(
  key: string,
  label: string,
  order: number,
  alignment: UicEditField["alignment"] = "Left",
  zone: UicEditField["zone"] = "Header"
): UicEditField {
  return { key, order, colSpan: 1, caption: label, visible: true, mandatory: false, alignment, spaceBefore: 0, vAlign: "top", zone };
}

function alignmentAt(index: number, columns: 2 | 3): UicEditField["alignment"] {
  if (columns === 3) return (["Left", "Center", "Right"] as const)[index % 3];
  return index % 2 === 0 ? "Left" : "Right";
}

export type UicHomePlacement = Record<string, { order: number; alignment: UicEditField["alignment"] }>;

function buildDefaultFields(
  defaultOrder: Record<string, number>,
  fieldLabels: Record<string, string>,
  columns: 2 | 3,
  home?: UicHomePlacement
) {
  const keys = Object.entries(defaultOrder)
    .sort((a, b) => a[1] - b[1])
    .map(([key]) => key);
  const map: Record<string, UicEditField> = {};
  keys.forEach((key, index) => {
    const placed = home?.[key];
    map[key] = defaultField(
      key,
      fieldLabels[key] ?? key,
      placed?.order ?? Math.floor(index / columns) + 1,
      placed?.alignment ?? alignmentAt(index, columns)
    );
  });
  return map;
}

function matchesPairedDefaults(rows: UicFieldPosition[], paired: Record<string, UicEditField>) {
  const keys = Object.keys(paired);
  if (rows.length !== keys.length) return false;
  return rows.every((row) => {
    const expected = paired[row.FieldKey];
    if (!expected) return false;
    const alignment = row.Alignment === "Center" || row.Alignment === "Right" ? row.Alignment : "Left";
    const order = row.SeqNo > 0 ? row.SeqNo : 1;
    return alignment === expected.alignment && order === expected.order;
  });
}

export function useUicEditSession(params: {
  enabled: boolean;
  tmplCode: string | null;
  objType: string;
  defaultOrder: Record<string, number>;
  fieldLabels: Record<string, string>;
  columns?: 2 | 3;
  home?: UicHomePlacement;
}) {
  const { enabled, tmplCode, objType, defaultOrder, fieldLabels, columns = 2, home } = params;
  const [fields, setFields] = useState<Record<string, UicEditField>>({});
  const [gaps, setGaps] = useState<UicGaps>(DEFAULT_UIC_GAPS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  // Dynamic (UDF) field keys are never in defaultOrder, so they'd otherwise fall outside
  // the backend's validFieldKeys sanitization and silently never persist. This tracks
  // every dynamic key this session has ever seen - loaded from a prior save, or added via
  // "Add to Header" - so save() can authorize them (and let a removed one's stale row be
  // cleaned up, since it's in validFieldKeys but no longer in the rows being written).
  const seenDynamicKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled || !tmplCode) return;
    let isMounted = true;
    setLoaded(false);

    const load = async () => {
      try {
        const rows = await getUicFieldPositions(tmplCode, objType);
        rows.forEach((row) => {
          if (row.FieldKey !== UIC_LAYOUT_KEY && !(row.FieldKey in defaultOrder)) {
            seenDynamicKeysRef.current.add(row.FieldKey);
          }
        });
        const layout = rows.find((row) => row.FieldKey === UIC_LAYOUT_KEY);
        const fieldRows = rows.filter((row) => row.FieldKey !== UIC_LAYOUT_KEY);
        const paired = buildDefaultFields(defaultOrder, fieldLabels, columns);
        const map = buildDefaultFields(defaultOrder, fieldLabels, columns, home);
        const untouched = fieldRows.length === 0 || matchesPairedDefaults(fieldRows, paired);
        const legacy = !untouched && fieldRows.length > 0 && fieldRows.every((row) => (row.Alignment || "Left") === "Left" && row.SeqNo % 10 === 0);
        const applyRow = (row: UicFieldPosition, order: number, alignment: UicEditField["alignment"]) => {
          const spacing = parseFieldSpacing(row.Caption);
          map[row.FieldKey] = {
            key: row.FieldKey,
            order,
            colSpan: 1,
            caption: fieldLabels[row.FieldKey] || row.FieldKey,
            visible: true,
            mandatory: row.Mandatory === "Y",
            alignment,
            spaceBefore: spacing.spaceBefore,
            vAlign: spacing.vAlign,
            zone: row.Zone === "Footer" ? "Footer" : "Header",
          };
        };
        if (!untouched && legacy) {
          [...fieldRows]
            .sort((a, b) => a.SeqNo - b.SeqNo)
            .forEach((row, index) => applyRow(row, Math.floor(index / columns) + 1, alignmentAt(index, columns)));
        } else if (!untouched) {
          fieldRows.forEach((row) => {
            const alignment = row.Alignment === "Center" || row.Alignment === "Right" ? row.Alignment : "Left";
            applyRow(row, row.SeqNo > 0 ? row.SeqNo : 1, alignment);
          });
        }
        if (isMounted) {
          setFields(map);
          setGaps({
            x: layout && layout.ColSpan > 0 ? Math.min(48, layout.ColSpan) : DEFAULT_UIC_GAPS.x,
            y: layout ? Math.max(0, Math.min(48, layout.SeqNo)) : DEFAULT_UIC_GAPS.y,
          });
        }
      } catch {
        if (isMounted) setFields(buildDefaultFields(defaultOrder, fieldLabels, columns, home));
      } finally {
        if (isMounted) setLoaded(true);
      }
    };

    void load();
    return () => {
      isMounted = false;
    };
  }, [enabled, tmplCode, objType, columns, home, defaultOrder, fieldLabels]);

  const updateField = useCallback(
    (key: string, patch: Partial<UicEditField>) => {
      setFields((prev) => ({
        ...prev,
        [key]: { ...(prev[key] ?? defaultField(key, fieldLabels[key] ?? key, defaultOrder[key] ?? 0)), ...patch },
      }));
    },
    [fieldLabels, defaultOrder]
  );

  const placeField = useCallback((
    key: string,
    insertAt: number,
    alignment: UicEditField["alignment"],
    scope: string[],
    variant: "columns" | "stack",
    spaceBefore?: number
  ) => {
    setFields((prev) => {
      const moving = prev[key];
      if (!moving) return prev;
      const next = { ...prev };
      const others = scope.filter((fieldKey) => fieldKey !== key && next[fieldKey]);
      const ordered = (keys: string[], align?: UicEditField["alignment"]) =>
        keys
          .filter((fieldKey) => align == null || next[fieldKey].alignment === align)
          .sort((a, b) => next[a].order - next[b].order || a.localeCompare(b));

      const write = (keys: string[], align?: UicEditField["alignment"]) => {
        keys.forEach((fieldKey, index) => {
          const current = next[fieldKey];
          next[fieldKey] = {
            ...current,
            order: index + 1,
            colSpan: 1,
            alignment: align ?? current.alignment,
            spaceBefore: fieldKey === key && spaceBefore != null ? spaceBefore : current.spaceBefore,
          };
        });
      };

      if (variant === "stack") {
        const list = ordered(others);
        list.splice(Math.max(0, Math.min(list.length, insertAt - 1)), 0, key);
        write(list);
        return next;
      }

      const destination = ordered(others, alignment);
      destination.splice(Math.max(0, Math.min(destination.length, insertAt - 1)), 0, key);
      write(destination, alignment);
      if (moving.alignment !== alignment) write(ordered(others, moving.alignment));
      return next;
    });
  }, []);

  const setGap = useCallback((axis: keyof UicGaps, value: number) => {
    setGaps((prev) => ({ ...prev, [axis]: Math.max(0, Math.min(48, value)) }));
  }, []);

  const addField = useCallback((key: string, label: string, zone: UicEditField["zone"] = "Header") => {
    seenDynamicKeysRef.current.add(key);
    setFields((prev) => {
      if (prev[key]) return prev;
      const maxOrder = Object.values(prev).reduce((max, f) => Math.max(max, f.order), 0);
      return { ...prev, [key]: defaultField(key, label, maxOrder + 10, "Left", zone) };
    });
  }, []);

  const removeField = useCallback((key: string) => {
    setFields((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const save = useCallback(async () => {
    if (!tmplCode) return;
    setSaving(true);
    try {
      const rows: Partial<UicFieldPosition>[] = Object.values(fields)
        .sort((a, b) => a.order - b.order)
        .map((f) => ({
          FieldKey: f.key,
          Zone: f.zone,
          SeqNo: f.order,
          ColSpan: 1,
          Caption: formatFieldSpacing(f.spaceBefore, f.vAlign),
          Visible: f.visible ? "Y" : "N",
          Mandatory: f.mandatory ? "Y" : "N",
          Alignment: f.alignment,
        }));
      rows.push({
        FieldKey: UIC_LAYOUT_KEY,
        Zone: "Header",
        SeqNo: gaps.y,
        ColSpan: Math.max(1, gaps.x),
        Caption: "layout",
        Visible: "Y",
        Mandatory: "N",
        Alignment: "Left",
      });
      const validFieldKeys = [...Object.keys(defaultOrder), UIC_LAYOUT_KEY, ...seenDynamicKeysRef.current];
      await saveUicFieldPositions(tmplCode, objType, rows, validFieldKeys);
    } finally {
      setSaving(false);
    }
  }, [tmplCode, objType, fields, gaps, defaultOrder, fieldLabels]);

  return { fields, gaps, setGap, loaded, saving, updateField, placeField, addField, removeField, save };
}
