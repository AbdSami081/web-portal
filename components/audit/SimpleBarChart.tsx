"use client";

import { useState } from "react";

export function SimpleBarChart({
  data,
  color,
  height = 120,
}: {
  data: { label: string; value: number }[];
  color: string;
  height?: number;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const barWidth = data.length > 0 ? 100 / data.length : 100;

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-slate-400" style={{ height }}>
        No data for this range.
      </div>
    );
  }

  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-1 text-[11px] text-slate-400">
        <span>Peak: <span className="font-bold text-slate-600">{max === 1 && total === 0 ? 0 : max}</span></span>
        <span>Total: <span className="font-bold text-slate-600">{total}</span></span>
      </div>
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <line x1={0} y1={height - 1} x2={100} y2={height - 1} stroke="#e2e8f0" strokeWidth={0.5} />
          {data.map((d, i) => {
            const barHeight = d.value === 0 ? 0.5 : (d.value / max) * (height - 16);
            const x = i * barWidth;
            const w = Math.max(barWidth * 0.6, 0.6);
            const cx = x + (barWidth - w) / 2;
            return (
              <rect
                key={i}
                x={cx}
                y={height - 1 - barHeight}
                width={w}
                height={barHeight}
                rx={0.6}
                fill={color}
                opacity={d.value === 0 ? 0.15 : hoverIndex === null || hoverIndex === i ? 1 : 0.35}
                onMouseEnter={() => setHoverIndex(i)}
                onMouseLeave={() => setHoverIndex(null)}
              />
            );
          })}
        </svg>
        {hoverIndex !== null && data[hoverIndex] && (
          <div className="absolute top-0 left-0 bg-slate-900 text-white text-[10px] rounded px-2 py-1 pointer-events-none">
            {data[hoverIndex].label}: {data[hoverIndex].value}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}
