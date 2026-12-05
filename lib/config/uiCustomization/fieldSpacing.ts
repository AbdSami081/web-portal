export const UIC_LAYOUT_KEY = "UicLayout";

export type UicVAlign = "top" | "middle" | "bottom";

export interface UicGaps {
  x: number;
  y: number;
}

export const DEFAULT_UIC_GAPS: UicGaps = { x: 16, y: 8 };

export function parseFieldSpacing(caption: string | null | undefined): { spaceBefore: number; vAlign: UicVAlign } {
  const match = /^(-?\d+)\|(top|middle|bottom)$/.exec(caption ?? "");
  if (!match) return { spaceBefore: 0, vAlign: "top" };
  return {
    spaceBefore: Math.max(0, Math.min(48, Number(match[1]))),
    vAlign: match[2] as UicVAlign,
  };
}

export function formatFieldSpacing(spaceBefore: number, vAlign: UicVAlign) {
  return `${Math.max(0, Math.min(48, spaceBefore))}|${vAlign}`;
}

export function vAlignStyle(vAlign: UicVAlign): "start" | "center" | "end" {
  switch (vAlign) {
    case "top":
      return "start";
    case "middle":
      return "center";
    case "bottom":
      return "end";
    default: {
      const exhaustive: never = vAlign;
      return exhaustive;
    }
  }
}
