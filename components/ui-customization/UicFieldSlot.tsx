"use client";

import { createContext, ReactNode, useCallback, useContext, useId, useLayoutEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useDraggable } from "@dnd-kit/core";
import { GripVertical, X } from "lucide-react";

import { useUicConfig } from "@/hooks/useDocumentTemplate";
import { UicVAlign, vAlignStyle } from "@/lib/config/uiCustomization/fieldSpacing";
import { columnOfAlignment, UicAlignment, useUicEditContext } from "@/components/ui-customization/UicEditOverlay";

interface FieldMeta {
  alignment: UicAlignment;
  order: number;
  spaceBefore: number;
  vAlign: UicVAlign;
}

interface UicGridContextValue {
  id: string;
  variant: "columns" | "stack";
  columns: 2 | 3;
  rowGap: number;
  columnGap: number;
  members: string[];
  register: (key: string) => void;
  unregister: (key: string) => void;
  meta: (key: string) => FieldMeta | null;
}

const UicGridContext = createContext<UicGridContextValue>({
  id: "",
  variant: "columns",
  columns: 2,
  rowGap: 8,
  columnGap: 16,
  members: [],
  register: () => {},
  unregister: () => {},
  meta: () => null,
});

function useGridMember(fieldKey: string) {
  const grid = useContext(UicGridContext);
  const { register, unregister } = grid;
  useLayoutEffect(() => {
    register(fieldKey);
    return () => unregister(fieldKey);
  }, [fieldKey, register, unregister]);
  return grid;
}

function rankOf(members: string[], meta: (key: string) => FieldMeta | null, alignment: UicAlignment, variant: "columns" | "stack", fieldKey: string, fallback: number) {
  const index = rankedKeys(members, meta, alignment, variant).indexOf(fieldKey);
  return index >= 0 ? index + 1 : fallback;
}

function rankedKeys(members: string[], meta: (key: string) => FieldMeta | null, alignment: UicAlignment, variant: "columns" | "stack", ignoreKey?: string | null) {
  return members
    .filter((key) => {
      if (key === ignoreKey) return false;
      const item = meta(key);
      if (!item) return false;
      return variant === "stack" || item.alignment === alignment;
    })
    .sort((a, b) => {
      const left = meta(a);
      const right = meta(b);
      return (left?.order ?? 0) - (right?.order ?? 0) || a.localeCompare(b);
    });
}

function placementStyle(alignment: UicAlignment, variant: "columns" | "stack", vAlign: UicVAlign, row: number, columns: 2 | 3, spaceBefore: number) {
  const horizontal = alignment === "Right" ? "end" : alignment === "Center" ? "center" : "start";
  return {
    gridRow: row,
    gridColumn: variant === "columns" ? columnOfAlignment(alignment, columns) : undefined,
    order: row,
    marginTop: spaceBefore,
    justifySelf: variant === "columns" ? horizontal : undefined,
    alignSelf: variant === "stack" ? horizontal : vAlignStyle(vAlign),
  } as const;
}

function FieldToolbar({ fieldKey, rank }: { fieldKey: string; rank: number }) {
  const grid = useContext(UicGridContext);
  const { fields, placeField, updateField, removeField, selectField } = useUicEditContext();
  const field = fields[fieldKey];
  if (!field) return null;

  const move = (alignment: UicAlignment) => {
    placeField(fieldKey, rank, alignment, grid.members, grid.variant);
  };
  const setSpace = (value: number) => updateField(fieldKey, { spaceBefore: Math.max(0, Math.min(48, value)) });
  const setVAlign = (vAlign: UicVAlign) => updateField(fieldKey, { vAlign });
  const isRemovable = fieldKey.startsWith("U_");

  return (
    <div className="absolute -top-7 left-0 z-20 flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1 py-0.5 text-[10px] shadow" onClick={(event) => event.stopPropagation()}>
      {(["Left", "Center", "Right"] as const).map((alignment) => (
        <button key={alignment} type="button" className={`rounded px-1.5 py-0.5 ${field.alignment === alignment ? "bg-primary text-primary-foreground" : "text-slate-600"}`} onClick={() => move(alignment)}>
          {alignment === "Left" ? "Left" : alignment === "Center" ? "Center" : "Right"}
        </button>
      ))}
      <span className="mx-0.5 h-3 w-px bg-slate-200" />
      {(["top", "middle", "bottom"] as const).map((vAlign) => (
        <button key={vAlign} type="button" className={`rounded px-1.5 py-0.5 ${field.vAlign === vAlign ? "bg-primary text-primary-foreground" : "text-slate-600"}`} onClick={() => setVAlign(vAlign)}>
          {vAlign === "top" ? "Top" : vAlign === "middle" ? "Mid" : "Bot"}
        </button>
      ))}
      <span className="mx-0.5 h-3 w-px bg-slate-200" />
      <button type="button" className="h-4 w-4 rounded border border-slate-200" onClick={() => setSpace(field.spaceBefore - 4)}>−</button>
      <span className="w-4 text-center">{field.spaceBefore}</span>
      <button type="button" className="h-4 w-4 rounded border border-slate-200" onClick={() => setSpace(field.spaceBefore + 4)}>+</button>
      {isRemovable && (
        <>
          <span className="mx-0.5 h-3 w-px bg-slate-200" />
          <button
            type="button"
            title="Remove from layout"
            className="flex h-4 w-4 items-center justify-center rounded border border-rose-200 text-rose-500 hover:bg-rose-50"
            onClick={() => {
              removeField(fieldKey);
              selectField(null);
            }}
          >
            <X className="h-3 w-3" />
          </button>
        </>
      )}
    </div>
  );
}

function StaticFieldSlot({
  fieldKey,
  order,
  alignment,
  spaceBefore,
  vAlign,
  children,
}: {
  fieldKey: string;
  order: number;
  alignment: UicAlignment;
  spaceBefore: number;
  vAlign: UicVAlign;
  children: ReactNode;
}) {
  const { hasLayout } = useUicConfig();
  const grid = useGridMember(fieldKey);
  if (!hasLayout) return <div data-uic-field={fieldKey}>{children}</div>;

  const row = rankOf(grid.members, grid.meta, alignment, grid.variant, fieldKey, order);
  const widthClass = grid.variant === "columns" ? "w-fit max-w-full [&>div]:!w-auto [&>div]:!justify-start" : "w-full";

  return (
    <div
      data-uic-field={fieldKey}
      data-uic-row={row}
      data-uic-align={alignment}
      className={`relative ${widthClass}`}
      style={placementStyle(alignment, grid.variant, vAlign, row, grid.columns, spaceBefore)}
    >
      {children}
    </div>
  );
}

function DraggableFieldSlot({ fieldKey, children }: { fieldKey: string; children: ReactNode }) {
  const { fields, activeKey, selectedKey, dropTarget, selectField } = useUicEditContext();
  const grid = useGridMember(fieldKey);
  const field = fields[fieldKey];
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: fieldKey });

  if (!field) return <>{children}</>;

  const row = rankOf(grid.members, grid.meta, field.alignment, grid.variant, fieldKey, field.order);
  const resting = rankedKeys(grid.members, grid.meta, field.alignment, grid.variant, activeKey);
  const restingRank = resting.indexOf(fieldKey) + 1;
  const showMarker = !!dropTarget && dropTarget.gridId === grid.id && (grid.variant === "stack" || dropTarget.alignment === field.alignment) && activeKey !== fieldKey;
  const markerBefore = showMarker && restingRank === dropTarget.insertAt;
  const markerAfter = showMarker && restingRank === resting.length && dropTarget.insertAt === resting.length + 1;

  return (
    <div
      ref={setNodeRef}
      data-uic-field={fieldKey}
      data-uic-row={row}
      data-uic-align={field.alignment}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("button, input, select, textarea, a")) return;
        selectField(fieldKey);
      }}
      style={placementStyle(field.alignment, grid.variant, field.vAlign, row, grid.columns, field.spaceBefore)}
      className={`relative rounded-md outline outline-1 outline-dashed ${
        grid.variant === "columns" ? "w-fit max-w-full [&>div]:!w-auto [&>div]:!justify-start" : "w-full"
      } ${
        markerBefore ? "shadow-[inset_0_3px_0_0_#2563eb]" : markerAfter ? "shadow-[inset_0_-3px_0_0_#2563eb]" : ""
      } ${selectedKey === fieldKey ? "outline-blue-500" : isDragging || activeKey === fieldKey ? "outline-blue-300 opacity-30" : "outline-slate-300"}`}
    >
      {selectedKey === fieldKey && !activeKey && <FieldToolbar fieldKey={fieldKey} rank={row} />}
      <span
        {...attributes}
        {...listeners}
        className="absolute -left-2.5 -top-2.5 z-10 flex h-5 w-5 cursor-grab items-center justify-center rounded-full bg-blue-500 text-white shadow active:cursor-grabbing"
      >
        <GripVertical className="h-3 w-3" />
      </span>
      {children}
    </div>
  );
}

export function UicFieldSlot({
  fieldKey,
  defaultOrder,
  children,
}: {
  fieldKey: string;
  defaultOrder: number;
  children: ReactNode;
}) {
  const { enabled } = useUicEditContext();
  const { getFieldOrder, getFieldAlignment, getFieldSpace, getFieldVAlign } = useUicConfig();

  if (enabled) return <DraggableFieldSlot fieldKey={fieldKey}>{children}</DraggableFieldSlot>;

  return (
    <StaticFieldSlot
      fieldKey={fieldKey}
      order={getFieldOrder(fieldKey, defaultOrder)}
      alignment={getFieldAlignment(fieldKey)}
      spaceBefore={getFieldSpace(fieldKey)}
      vAlign={getFieldVAlign(fieldKey)}
    >
      {children}
    </StaticFieldSlot>
  );
}

export function UicFieldGrid({
  variant = "columns",
  columns: baseColumns = 2,
  className,
  children,
}: {
  variant?: "columns" | "stack";
  columns?: 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const { enabled, fields, gaps: editGaps, dropTarget } = useUicEditContext();
  const { hasLayout, gaps: savedGaps, getFieldAlignment, getFieldOrder, getFieldSpace, getFieldVAlign } = useUicConfig();
  const [members, setMembers] = useState<string[]>([]);
  const register = useCallback((key: string) => {
    setMembers((prev) => (prev.includes(key) ? prev : [...prev, key]));
  }, []);
  const unregister = useCallback((key: string) => {
    setMembers((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : prev));
  }, []);

  const meta = useCallback((key: string): FieldMeta | null => {
    if (enabled && fields[key]) {
      const field = fields[key];
      return { alignment: field.alignment, order: field.order, spaceBefore: field.spaceBefore, vAlign: field.vAlign };
    }
    if (!hasLayout) return null;
    return {
      alignment: getFieldAlignment(key),
      order: getFieldOrder(key, 0),
      spaceBefore: getFieldSpace(key),
      vAlign: getFieldVAlign(key),
    };
  }, [enabled, fields, hasLayout, getFieldAlignment, getFieldOrder, getFieldSpace, getFieldVAlign]);

  const memberCenter = members.some((key) => meta(key)?.alignment === "Center");
  const resting: 2 | 3 = baseColumns === 3 || memberCenter ? 3 : 2;
  const liveColumns: 2 | 3 = dropTarget?.gridId === id ? dropTarget.columns : resting;
  const positioned = variant === "columns" && (enabled || hasLayout);
  const gaps = enabled ? editGaps : savedGaps;
  const gridClass = positioned
    ? liveColumns === 3
      ? "grid grid-cols-1 items-start md:grid-cols-3"
      : "grid grid-cols-1 items-start md:grid-cols-2"
    : className;

  return (
    <UicGridContext.Provider value={{ id, variant, columns: positioned ? liveColumns : baseColumns, rowGap: gaps.y, columnGap: gaps.x, members, register, unregister, meta }}>
      <div
        data-uic-grid={id}
        data-uic-variant={variant}
        data-uic-columns={String(baseColumns)}
        className={gridClass}
        style={enabled || hasLayout ? { columnGap: gaps.x, rowGap: gaps.y } : undefined}
      >
        {children}
      </div>
    </UicGridContext.Provider>
  );
}

export function UicGenericFieldSlot({ fieldKey, label }: { fieldKey: string; label: string }) {
  const { watch } = useFormContext();
  const value = watch(fieldKey);

  return (
    <DraggableFieldSlot fieldKey={fieldKey}>
      <div className="flex items-center gap-3">
        <span className="w-28 shrink-0 text-xs font-medium text-slate-500">{label}</span>
        <span className="truncate text-xs text-slate-700">{value != null && value !== "" ? String(value) : "—"}</span>
      </div>
    </DraggableFieldSlot>
  );
}

export function UicEditModeExtraFields({
  knownUdfKeys,
  zone = "Header",
}: {
  knownUdfKeys?: Set<string>;
  zone?: "Header" | "Footer";
}) {
  const { enabled, fields } = useUicEditContext();
  if (!enabled) return null;

  return (
    <>
      {Object.values(fields)
        // UDFs with a real, data-bound input elsewhere on this page (passed in via
        // knownUdfKeys) render through that slot instead - this generic placeholder is
        // only a fallback for documents that have no dedicated UDF renderer yet. `zone`
        // keeps a field added via "Add to Footer" out of the header's fallback (and
        // vice versa) - defaults to "Header" so the existing call site is unaffected.
        .filter((field) => field.key.startsWith("U_") && !knownUdfKeys?.has(field.key) && field.zone === zone)
        .map((field) => (
          <UicGenericFieldSlot key={field.key} fieldKey={field.key} label={field.caption} />
        ))}
    </>
  );
}
