// "use client";

// import { useEffect, useMemo, useState } from "react";
// import { cn } from "@/lib/utils";

// import {
//   Table,
//   TableBody,
//   TableCell,
//   TableHead,
//   TableHeader,
//   TableRow,
// } from "@/components/ui/table";

// type Column = {
//   key: string;
//   title: string;
//   width?: number;
//   className?: string;
// };

// type Props<T> = {
//   columns: Column[];
//   data: T[];

//   renderRow: (row: T, index: number) => React.ReactNode;

//   emptyMessage?: string;

//   onRowContextMenu?: (
//     e: React.MouseEvent,
//     row: T
//   ) => void;

//   rowClassName?: (row: T, index: number) => string;

//   maxHeight?: number | string;
//   emptyHeight?: number | string;
// };

// export function ResizableTable<T>({
//   columns,
//   data,
//   renderRow,
//   emptyMessage = "No data found",
//   onRowContextMenu,
//   rowClassName,
//   maxHeight = 260,
//   emptyHeight,
// }: Props<T>) {
//   const [columnWidths, setColumnWidths] = useState<Record<string, number>>(
//     () =>
//       columns.reduce((acc, col) => {
//         acc[col.key] = col.width || 180;
//         return acc;
//       }, {} as Record<string, number>)
//   );

//   const columnSignature = useMemo(
//     () =>
//       columns
//         .map((col) => `${col.key}:${col.width || 180}`)
//         .join("|"),
//     [columns]
//   );

//   useEffect(() => {
//     setColumnWidths((prev) =>
//       columns.reduce((acc, col) => {
//         acc[col.key] = prev[col.key] || col.width || 180;
//         return acc;
//       }, {} as Record<string, number>)
//     );
//   }, [columnSignature]);

//   const tableWidth = useMemo(
//     () =>
//       columns.reduce(
//         (total, col) =>
//           total +
//           (columnWidths[col.key] || col.width || 180),
//         0
//       ),
//     [columns, columnWidths]
//   );

//   const startResize = (
//     e: React.MouseEvent,
//     key: string
//   ) => {
//     e.preventDefault();

//     const startX = e.clientX;
//     const startWidth = columnWidths[key];

//     const onMouseMove = (moveEvent: MouseEvent) => {
//       const newWidth =
//         startWidth + (moveEvent.clientX - startX);

//       setColumnWidths((prev) => ({
//         ...prev,
//         [key]: Math.max(newWidth, 80),
//       }));
//     };

//     const onMouseUp = () => {
//       document.removeEventListener("mousemove", onMouseMove);
//       document.removeEventListener("mouseup", onMouseUp);
//     };

//     document.addEventListener("mousemove", onMouseMove);
//     document.addEventListener("mouseup", onMouseUp);
//   };

//   return (
//     <div
//       className={`resizable-table w-full max-w-full min-w-0 [&_td]:border-r [&_td]:border-b [&_td]:border-gray-200 [&_td]:h-5 [&_td]:py-0 [&_td]:leading-tight [&>[data-slot=table-container]]:overflow-x-auto [&>[data-slot=table-container]]:max-h-[var(--rt-max-h)] ${
//         data.length === 0
//           ? "[&>[data-slot=table-container]]:h-[var(--rt-empty-h)] [&>[data-slot=table-container]]:max-h-[var(--rt-empty-h)] [&>[data-slot=table-container]]:overflow-y-hidden"
//           : "[&>[data-slot=table-container]]:overflow-y-auto"
//       }`}
//       style={
//         {
//           "--rt-max-h":
//             typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight,
//           "--rt-empty-h":
//             typeof (emptyHeight ?? maxHeight) === "number"
//               ? `${emptyHeight ?? maxHeight}px`
//               : emptyHeight ?? maxHeight,
//         } as React.CSSProperties
//       }
//     >
//       <Table
//         className="table-fixed text-xs border-separate border-spacing-0"
//         style={{ minWidth: tableWidth }}
//       >
//         <colgroup>
//           {columns.map((col) => (
//             <col
//               key={col.key}
//               style={{ width: columnWidths[col.key] }}
//             />
//           ))}
//         </colgroup>

//         <TableHeader>
//           <TableRow className="hover:bg-transparent">
//             {columns.map((col) => (
//               <TableHead
//                 key={col.key}
//                 data-fms-field={col.key}
//                 className={`sticky top-0 z-20 bg-brand-dark-soft whitespace-nowrap border-r border-b border-brand-line h-8 px-2 py-0.5 text-[11.5px] font-semibold text-white ${
//                   col.className || ""
//                 }`}
//               >
//                 <div className="pr-2">{col.title}</div>

//                 <div
//                   onMouseDown={(e) => startResize(e, col.key)}
//                   className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-white/30"
//                 />
//               </TableHead>
//             ))}
//           </TableRow>
//         </TableHeader>

//         <TableBody>
//           {data.length === 0 ? (
//             <TableRow>
//               <TableCell
//                 colSpan={columns.length}
//                 className="py-4 text-left text-gray-500 bg-white"
//                 style={{ height: "calc(var(--rt-empty-h) - 2rem)" }}
//               >
//                 {emptyMessage}
//               </TableCell>
//             </TableRow>
//           ) : (
//             data.map((row, index) => (
//               <TableRow
//                 key={index}
//                 onContextMenu={(e) =>
//                   onRowContextMenu?.(e, row)
//                 }
//                 className={cn("bg-white hover:bg-gray-50", rowClassName?.(row, index))}
//               >
//                 {renderRow(row, index)}
//               </TableRow>
//             ))
//           )}
//         </TableBody>
//       </Table>
//     </div>
//   );
// }





"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Column = {
  key: string;
  title: string;
  width?: number;
  className?: string;
};

type Props<T> = {
  columns: Column[];
  data: T[];

  renderRow: (row: T, index: number) => React.ReactNode;

  emptyMessage?: string;

  onRowContextMenu?: (
    e: React.MouseEvent,
    row: T
  ) => void;

  rowClassName?: (row: T, index: number) => string;

  maxHeight?: number | string;
  emptyHeight?: number | string;
};

export function ResizableTable<T>({
  columns,
  data,
  renderRow,
  emptyMessage = "No data found",
  onRowContextMenu,
  rowClassName,
  maxHeight = 260,
  emptyHeight,
}: Props<T>) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(
    () =>
      columns.reduce((acc, col) => {
        acc[col.key] = col.width || 180;
        return acc;
      }, {} as Record<string, number>)
  );

  const columnSignature = useMemo(
    () =>
      columns
        .map((col) => `${col.key}:${col.width || 180}`)
        .join("|"),
    [columns]
  );

  useEffect(() => {
    setColumnWidths((prev) =>
      columns.reduce((acc, col) => {
        acc[col.key] = prev[col.key] || col.width || 180;
        return acc;
      }, {} as Record<string, number>)
    );
  }, [columnSignature]);

  const tableWidth = useMemo(
    () =>
      columns.reduce(
        (total, col) =>
          total + (columnWidths[col.key] || col.width || 180),
        0
      ),
    [columns, columnWidths]
  );

  const startResize = (
    e: React.MouseEvent,
    key: string
  ) => {
    e.preventDefault();

    const startX = e.clientX;
    const startWidth = columnWidths[key];

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth =
        startWidth + (moveEvent.clientX - startX);

      setColumnWidths((prev) => ({
        ...prev,
        [key]: Math.max(newWidth, 80),
      }));
    };

    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const isEmpty = data.length === 0;

  return (
    <div
      className={cn(
        "resizable-table w-full max-w-full min-w-0",
        "[&_td]:border-r [&_td]:border-b [&_td]:border-gray-200",
        "[&_td]:h-5 [&_td]:py-0 [&_td]:leading-tight",
        "[&>[data-slot=table-container]]:overflow-x-auto",
        isEmpty
          ? [
              "[&>[data-slot=table-container]]:overflow-y-hidden",
              "[&>[data-slot=table-container]]:max-h-none",
            ]
          : [
              "[&>[data-slot=table-container]]:overflow-y-auto",
              "[&>[data-slot=table-container]]:max-h-[var(--rt-max-h)]",
            ]
      )}
      style={
        {
          "--rt-max-h":
            typeof maxHeight === "number"
              ? `${maxHeight}px`
              : maxHeight,

          "--rt-empty-h":
            typeof (emptyHeight ?? maxHeight) === "number"
              ? `${emptyHeight ?? maxHeight}px`
              : emptyHeight ?? maxHeight,
        } as React.CSSProperties
      }
    >
      <Table
        className="table-fixed text-xs border-separate border-spacing-0"
        style={{
          minWidth: tableWidth,
          ...(isEmpty ? { height: "var(--rt-empty-h)" } : {}),
        }}
      >
        <colgroup>
          {columns.map((col) => (
            <col
              key={col.key}
              style={{ width: columnWidths[col.key] }}
            />
          ))}
        </colgroup>

        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => (
              <TableHead
                key={col.key}
                data-fms-field={col.key}
                className={`sticky top-0 z-20 bg-brand-dark-soft whitespace-nowrap border-r border-b border-brand-line h-8 px-2 py-0.5 text-[11.5px] font-semibold text-white ${
                  col.className || ""
                }`}
              >
                <div className="pr-2">{col.title}</div>

                <div
                  onMouseDown={(e) => startResize(e, col.key)}
                  className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-white/30"
                />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>

        <TableBody>
          {isEmpty ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                className="py-4 text-left text-gray-500 bg-white"
                style={{
                  height: "calc(var(--rt-empty-h) - 2rem)",
                }}
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row, index) => (
              <TableRow
                key={index}
                onContextMenu={(e) =>
                  onRowContextMenu?.(e, row)
                }
                className={cn(
                  "bg-white hover:bg-gray-50",
                  rowClassName?.(row, index)
                )}
              >
                {renderRow(row, index)}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
