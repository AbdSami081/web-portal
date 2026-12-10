"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useUicEditSession, UicEditField, UicHomePlacement } from "@/hooks/useUicEditSession";
import { DEFAULT_UIC_GAPS, UicGaps } from "@/lib/config/uiCustomization/fieldSpacing";

export type UicAlignment = "Left" | "Center" | "Right";

export interface UicDropTarget {
  gridId: string;
  variant: "columns" | "stack";
  insertAt: number;
  alignment: UicAlignment;
  columns: 2 | 3;
  keys: string[];
  spaceBefore?: number;
}

interface UicEditContextValue {
  enabled: boolean;
  fields: Record<string, UicEditField>;
  activeKey: string | null;
  selectedKey: string | null;
  dropTarget: UicDropTarget | null;
  dragColumns: 2 | 3;
  gaps: UicGaps;
  addField: (key: string, label: string, zone?: "Header" | "Footer") => void;
  removeField: (key: string) => void;
  selectField: (key: string | null) => void;
  updateField: (key: string, patch: Partial<UicEditField>) => void;
  placeField: (key: string, insertAt: number, alignment: UicAlignment, scope: string[], variant: "columns" | "stack", spaceBefore?: number) => void;
  setGap: (axis: keyof UicGaps, value: number) => void;
}

const UicEditContext = createContext<UicEditContextValue>({
  enabled: false,
  fields: {},
  activeKey: null,
  selectedKey: null,
  dropTarget: null,
  dragColumns: 2,
  gaps: DEFAULT_UIC_GAPS,
  addField: () => {},
  removeField: () => {},
  selectField: () => {},
  updateField: () => {},
  placeField: () => {},
  setGap: () => {},
});

export function useUicEditContext() {
  return useContext(UicEditContext);
}

function columnOf(alignment: UicAlignment, columns: 2 | 3) {
  if (alignment === "Center") return 2;
  if (alignment === "Right") return columns === 3 ? 3 : 2;
  return 1;
}

function readDropTarget(activeKey: string, x: number, y: number, fields: Record<string, UicEditField>): UicDropTarget | null {
  const source = document.querySelector(`[data-uic-field="${CSS.escape(activeKey)}"]`);
  const grid = source?.closest("[data-uic-grid]") as HTMLElement | null;
  if (!grid) return null;
  const rect = grid.getBoundingClientRect();
  if (x < rect.left || x > rect.right || y < rect.top - 12 || y > rect.bottom + 36) return null;

  const variant = grid.getAttribute("data-uic-variant") === "stack" ? "stack" : "columns";
  const gridId = grid.getAttribute("data-uic-grid") || "";
  const baseColumns: 2 | 3 = grid.getAttribute("data-uic-columns") === "3" ? 3 : 2;
  const ratio = (x - rect.left) / Math.max(rect.width, 1);
  const overCenter = variant === "columns" && ratio >= 0.33 && ratio < 0.67;
  const anyCenter = Object.values(fields).some((field) => field.alignment === "Center");
  const columns: 2 | 3 = variant === "stack" ? 2 : baseColumns === 3 || anyCenter || overCenter ? 3 : 2;
  let alignment: UicAlignment = "Left";
  if (variant === "columns") {
    if (columns === 3) alignment = ratio < 0.33 ? "Left" : ratio < 0.67 ? "Center" : "Right";
    else alignment = ratio < 0.5 ? "Left" : "Right";
  }

  const nodes = Array.from(grid.querySelectorAll<HTMLElement>("[data-uic-field]"));
  const keys = nodes.map((node) => node.getAttribute("data-uic-field") || "").filter((key) => key.length > 0);
  const columnNodes = nodes
    .filter((node) => node.getAttribute("data-uic-field") !== activeKey)
    .filter((node) => variant === "stack" || node.getAttribute("data-uic-align") === alignment)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

  if (columnNodes.length === 0) {
    const spaceBefore = Math.max(0, Math.min(48, Math.round((y - rect.top) / 4) * 4));
    return { gridId, variant, insertAt: 1, alignment, columns, keys, spaceBefore };
  }

  let insertAt = 1;
  for (const node of columnNodes) {
    const box = node.getBoundingClientRect();
    if (y > box.top + box.height / 2) insertAt += 1;
  }

  return { gridId, variant, insertAt, alignment, columns, keys };
}

function FieldDragPreview({ fieldKey }: { fieldKey: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const source = document.querySelector(`[data-uic-field="${CSS.escape(fieldKey)}"]`);
    const host = hostRef.current;
    if (!source || !host) return;
    const clone = source.cloneNode(true) as HTMLElement;
    const width = source.getBoundingClientRect().width;
    clone.style.opacity = "1";
    clone.style.transform = "none";
    clone.style.width = `${width}px`;
    host.replaceChildren(clone);
  }, [fieldKey]);

  return <div ref={hostRef} className="pointer-events-none shadow-2xl rounded-md" />;
}

export function UicEditOverlay({
  enabled,
  templateName,
  tmplCode,
  objType,
  defaultOrder,
  fieldLabels,
  columns = 2,
  home,
  rightsUsers,
  onExit,
  children,
}: {
  enabled: boolean;
  templateName: string;
  tmplCode: string | null;
  objType: string;
  defaultOrder: Record<string, number>;
  fieldLabels: Record<string, string>;
  columns?: 2 | 3;
  home?: UicHomePlacement;
  rightsUsers?: { code: string; name: string }[];
  onExit: () => void;
  children: ReactNode;
}) {
  const editSession = useUicEditSession({ enabled, tmplCode, objType, defaultOrder, fieldLabels, columns, home });
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<UicDropTarget | null>(null);
  const fieldsRef = useRef(editSession.fields);
  fieldsRef.current = editSession.fields;
  const dropRef = useRef<UicDropTarget | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } })
  );

  useEffect(() => {
    if (!enabled) return;
    const onPointer = (event: PointerEvent) => {
      if (!activeKey) return;
      const next = readDropTarget(activeKey, event.clientX, event.clientY, fieldsRef.current);
      dropRef.current = next;
      setDropTarget(next);
    };
    window.addEventListener("pointermove", onPointer);
    return () => window.removeEventListener("pointermove", onPointer);
  }, [enabled, activeKey]);

  if (!enabled) {
    return <>{children}</>;
  }

  const restingColumns: 2 | 3 = Object.values(editSession.fields).some((field) => field.alignment === "Center") ? 3 : 2;
  const dragColumns = dropTarget?.columns ?? restingColumns;

  const handleDragStart = (event: DragStartEvent) => {
    const key = String(event.active.id);
    setActiveKey(key);
    const point = event.activatorEvent;
    if (point instanceof MouseEvent || point instanceof TouchEvent) {
      const x = point instanceof MouseEvent ? point.clientX : point.touches[0]?.clientX;
      const y = point instanceof MouseEvent ? point.clientY : point.touches[0]?.clientY;
      if (x == null || y == null) return;
      const next = readDropTarget(key, x, y, fieldsRef.current);
      dropRef.current = next;
      setDropTarget(next);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const key = String(event.active.id);
    const target = dropRef.current;
    if (target) editSession.placeField(key, target.insertAt, target.alignment, target.keys, target.variant, target.spaceBefore);
    setActiveKey(null);
    setDropTarget(null);
    dropRef.current = null;
  };

  const handleDragCancel = () => {
    setActiveKey(null);
    setDropTarget(null);
    dropRef.current = null;
  };

  const handleSave = async () => {
    try {
      await editSession.save();
      toast.success("UI layout saved.");
    } catch {
      toast.error("Failed to save the layout.");
    }
  };

  return (
    <UicEditContext.Provider
      value={{
        enabled,
        fields: editSession.fields,
        activeKey,
        selectedKey,
        dropTarget,
        dragColumns,
        gaps: editSession.gaps,
        addField: editSession.addField,
        removeField: editSession.removeField,
        selectField: setSelectedKey,
        updateField: editSession.updateField,
        placeField: editSession.placeField,
        setGap: editSession.setGap,
      }}
    >
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel}>
        <div className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-2 shadow-lg">
          <span className="px-1 text-xs font-semibold text-slate-700">Editing Layout — {templateName}</span>
          <span className="ml-1 flex items-center gap-1 border-l border-slate-200 pl-2 text-[11px] text-slate-600">
            <span>Row</span>
            <button type="button" className="h-5 w-5 rounded border border-slate-200" onClick={() => editSession.setGap("y", editSession.gaps.y - 4)}>−</button>
            <span className="w-4 text-center">{editSession.gaps.y}</span>
            <button type="button" className="h-5 w-5 rounded border border-slate-200" onClick={() => editSession.setGap("y", editSession.gaps.y + 4)}>+</button>
            <span className="ml-1">Column</span>
            <button type="button" className="h-5 w-5 rounded border border-slate-200" onClick={() => editSession.setGap("x", editSession.gaps.x - 4)}>−</button>
            <span className="w-4 text-center">{editSession.gaps.x}</span>
            <button type="button" className="h-5 w-5 rounded border border-slate-200" onClick={() => editSession.setGap("x", editSession.gaps.x + 4)}>+</button>
          </span>
          <Button size="sm" className="h-8 px-4 text-xs font-semibold" onClick={handleSave} disabled={editSession.saving}>
            {editSession.saving ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Save className="mr-1 h-3 w-3" />}
            Save UI
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onExit}>
            <X className="mr-1 h-3 w-3" />
            Exit
          </Button>
        </div>

        {rightsUsers && rightsUsers.length > 0 && (
          <div className="fixed top-16 right-3 z-40 w-56 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">Users With Document Rights</div>
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {rightsUsers.map((user) => (
                <div key={user.code} className="text-xs text-slate-600">
                  {user.name || user.code}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-14">{children}</div>
        <DragOverlay dropAnimation={{ duration: 180, easing: "ease" }}>
          {activeKey ? <FieldDragPreview fieldKey={activeKey} /> : null}
        </DragOverlay>
      </DndContext>
    </UicEditContext.Provider>
  );
}

export function columnOfAlignment(alignment: UicAlignment, columns: 2 | 3) {
  return columnOf(alignment, columns);
}
