// "use client";

// import { useEffect, useMemo, useState } from "react";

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
// };

// export function ResizableTable<T>({
//   columns,
//   data,
//   renderRow,
//   emptyMessage = "No data found",
//   onRowContextMenu,
//   rowClassName,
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
//     <div className="resizable-table overflow-auto w-full max-w-full min-w-0">
//       <Table
//         className="table-fixed text-xs"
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

//         <TableHeader className="sticky top-0 bg-neutral-900 z-10">
//           <TableRow className="border-neutral-700">
//             {columns.map((col) => (
//               <TableHead
//                 key={col.key}
//                 data-fms-field={col.key}
//                 className={`relative whitespace-nowrap border-r border-neutral-700 px-4 py-2 text-gray-300 ${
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
//                 className="py-4 text-left text-gray-500"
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
//                 className={rowClassName?.(row, index)}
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



///////   OLD CODE END ////////





////////// NEW CODE START //////////


// "use client";

// import { useEffect, useMemo, useState } from "react";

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
// };

// export function ResizableTable<T>({
//   columns,
//   data,
//   renderRow,
//   emptyMessage = "No data found",
//   onRowContextMenu,
//   rowClassName,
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
//     <div className="resizable-table relative overflow-auto w-full max-w-full min-w-0">
//       <Table
//         className="table-fixed text-xs"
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

//         <TableHeader className="sticky top-0 bg-[#ECF3FF] z-10">
//           <TableRow className="">
//             {columns.map((col) => (
//               <TableHead
//                 key={col.key}
//                 className={`relative whitespace-nowrap border-r border-neutral-700 px-4 py-2 text-[#465fff] ${col.className || ""
//                   }`}
//               >
//                 <div className="pr-2">{col.title}</div>

//                 <div
//                   onMouseDown={(e) => startResize(e, col.key)}
//                   className="absolute right-0 top-0 h-full w-1 cursor-col-resize "
//                 />
//               </TableHead>
//             ))}
//           </TableRow>
//         </TableHeader>

//         <TableBody>
//           {data.length === 0 ? (
//             Array.from({ length: 25 }).map((_, index) => (
//               <TableRow
//                 key={`empty-row-${index}`}
//                 // className="hover:bg-transparent"
//               >
//                 {columns.map((_, columnIndex) => (
//                   <TableCell
//                     key={columnIndex}
//                     className="h-2 border border-gray-200 bg-white "
//                   >
//                     <div className="w-full rounded-sm border-gray-200 " />
//                   ababcfdf
//                   </TableCell>
//                 ))}
//               </TableRow>
//             ))



//             // <TableRow>
//             //       <TableCell
//             //         colSpan={columns.length}
//             //         className="py-4 text-left text-gray-500"
//             //       >
//             //         {emptyMessage}
//             //       </TableCell>
//             //     </TableRow>


//           ) : (
//             data.map((row, index) => (
//               <TableRow
//                 key={index}
//                 onContextMenu={(e) =>
//                   onRowContextMenu?.(e, row)
//                 }
//                 className={rowClassName?.(row, index)}
//               >
//                 {renderRow(row, index)}
//               </TableRow>
//             ))
//           )}
//         </TableBody>
//       </Table>
//     </div>

//     // <></>


  
//   );
// }












// NEW CODE TABLE DATA POINTED WALA

// "use client";

// import React, {
//   useEffect,
//   useMemo,
//   useState,
// } from "react";

// import {
//   Table,
//   TableHeader,
//   TableRow,
//   TableHead,
//   TableBody,
//   TableCell,
// } from "@/components/ui/table";

// type Column<T> = {
//   key: string;
//   title: string;
//   width?: number;
//   className?: string;
// };

// type Props<T> = {
//   columns: Column<T>[];
//   data: T[];
//   renderRow: (row: T, index: number) => React.ReactNode;
//   emptyMessage?: string;
//   onRowContextMenu?: (
//     e: React.MouseEvent<HTMLTableRowElement>,
//     row: T
//   ) => void;
//   rowClassName?: (row: T, index: number) => string;
// };

// export function ResizableTable<T>({
//   columns,
//   data,
//   renderRow,
//   emptyMessage = "No data found",
//   onRowContextMenu,
//   rowClassName,
// }: Props<T>) {
//   const [columnWidths, setColumnWidths] = useState<
//     Record<string, number>
//   >(() =>
//     columns.reduce((acc, col) => {
//       acc[col.key] = col.width || 180;
//       return acc;
//     }, {} as Record<string, number>)
//   );

//   // Update widths when columns change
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
//         acc[col.key] =
//           prev[col.key] || col.width || 180;

//         return acc;
//       }, {} as Record<string, number>)
//     );
//   }, [columnSignature, columns]);

//   // Calculate total table width
//   const tableWidth = useMemo(
//     () =>
//       columns.reduce(
//         (total, col) =>
//           total +
//           (columnWidths[col.key] ||
//             col.width ||
//             180),
//         0
//       ),
//     [columns, columnWidths]
//   );

//   // Column resizing
//   const startResize = (
//     e: React.MouseEvent<HTMLDivElement>,
//     key: string
//   ) => {
//     e.preventDefault();
//     e.stopPropagation();

//     const startX = e.clientX;
//     const startWidth =
//       columnWidths[key] || 180;

//     const onMouseMove = (
//       moveEvent: MouseEvent
//     ) => {
//       const newWidth =
//         startWidth +
//         (moveEvent.clientX - startX);

//       setColumnWidths((prev) => ({
//         ...prev,
//         [key]: Math.max(newWidth, 80),
//       }));
//     };

//     const onMouseUp = () => {
//       document.removeEventListener(
//         "mousemove",
//         onMouseMove
//       );

//       document.removeEventListener(
//         "mouseup",
//         onMouseUp
//       );
//     };

//     document.addEventListener(
//       "mousemove",
//       onMouseMove
//     );

//     document.addEventListener(
//       "mouseup",
//       onMouseUp
//     );
//   };

//   return (
//     <div
//       className="
//         resizable-table
//         relative
//         w-full
//         min-w-0
//         max-w-full
//         overflow-auto
//         rounded-sm
//         border
//         border-[#E5E6E8]
//         bg-white
//       "
//     >
//       <Table
//         className="
//           table-fixed
//           border-collapse
//           text-xs
//           text-slate-700
//         "
//         style={{
//           width: tableWidth,
//           minWidth: "100%",
//         }}
//       >
//         {/* Column widths */}
//         <colgroup>
//           {columns.map((col) => (
//             <col
//               key={col.key}
//               style={{
//                 width:
//                   columnWidths[col.key] ||
//                   col.width ||
//                   180,
//               }}
//             />
//           ))}
//         </colgroup>

//         {/* Fixed / sticky header */}
//         <TableHeader
//           className="
//             sticky
//             top-0
//             z-30
//             bg-[#ECF3FF]
//           "
//         >
//           <TableRow
//             className="
//               bg-[#ECF3FF]
//               hover:bg-[#ECF3FF]
//             "
//           >
//             {columns.map((col) => (
//               <TableHead
//                 key={col.key}
//                 className={`
//                   sticky
//                   top-0
//                   z-30
//                   h-2
//                   whitespace-nowrap
//                   border
//                   border-[#E5E6E8]
//                   bg-[#ECF3FF]
//                   px-3
//                   py-2
//                   text-left
//                   text-[11px]
//                   font-bold
//                   text-[#465fff]
//                   ${col.className || ""}
//                 `}
//               >
//                 <div className="relative flex items-center ">
//                   <span className="truncate">
//                     {col.title}
//                   </span>

//                   {/* Resize handle */}
//                   <div
//                     onMouseDown={(e) =>
//                       startResize(e, col.key)
//                     }
//                     className="
//                       absolute
//                       right-[-12px]
//                       top-[-8px]
//                       z-40
//                       h-3
//                       w-1
//                       cursor-col-resize
//                       select-none
//                       hover:bg-[#465fff]
//                     "
//                   />
//                 </div>
//               </TableHead>
//             ))}
//           </TableRow>
//         </TableHeader>

//         {/* Scrollable table content */}
//         <TableBody>
//           {data.length === 0 ? (
//             Array.from({ length: 25 }).map(
//               (_, index) => (
//                 <TableRow
//                   key={`empty-row-${index}`}
//                   className="
//                     h-1
//                     bg-white
//                     hover:bg-white
//                   "
//                 >
//                   {columns.map((col) => (
//                     <TableCell
//                       key={col.key}
//                       className="
//                         h-1
//                         whitespace-nowrap
//                         border-b
//                         border-r
//                         border-[#E5E6E8]
                      
                      
//                       "
//                     >
//                       <div className="w-full" />
//                       dfdgs
//                     </TableCell>
//                   ))}
//                 </TableRow>
//               )
//             )
//           ) : (
//             data.map((row, index) => (
//               <TableRow
//                 key={index}
//                 onContextMenu={(e) =>
//                   onRowContextMenu?.(e, row)
//                 }
//                 className={`
//                   h-8
//                   bg-white
//                   hover:bg-[#EDF5FC]
//                   ${rowClassName?.(row, index) || ""}
//                 `}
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

import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";

type Column<T> = {
  key: string;
  title: string;
  width?: number;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  renderRow: (row: T, index: number) => React.ReactNode;
  emptyMessage?: string;
  variant?: "default" | "sales";
  disabled?: boolean;
  onRowContextMenu?: (
    e: React.MouseEvent<HTMLTableRowElement>,
    row: T
  ) => void;
  rowClassName?: (row: T, index: number) => string;
};

export function ResizableTable<T>({
  columns,
  data,
  renderRow,
  emptyMessage = "No items added yet.",
  variant = "default",
  disabled = false,
  onRowContextMenu,
  rowClassName,
}: Props<T>) {
  const isSalesTable = variant === "sales";

  const [columnWidths, setColumnWidths] = useState<
    Record<string, number>
  >(() =>
    columns.reduce((acc, col) => {
      acc[col.key] = col.width || 180;
      return acc;
    }, {} as Record<string, number>)
  );

  // Update widths when columns change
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
        acc[col.key] =
          prev[col.key] || col.width || 180;

        return acc;
      }, {} as Record<string, number>)
    );
  }, [columnSignature, columns]);

  // Calculate total table width
  const tableWidth = useMemo(
    () =>
      columns.reduce(
        (total, col) =>
          total +
          (columnWidths[col.key] ||
            col.width ||
            180),
        0
      ),
    [columns, columnWidths]
  );

  // Column resizing
  const startResize = (
    e: React.MouseEvent<HTMLDivElement>,
    key: string
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startWidth =
      columnWidths[key] || 180;

    const onMouseMove = (
      moveEvent: MouseEvent
    ) => {
      const newWidth =
        startWidth +
        (moveEvent.clientX - startX);

      setColumnWidths((prev) => ({
        ...prev,
        [key]: Math.max(newWidth, 80),
      }));
    };

    const onMouseUp = () => {
      document.removeEventListener(
        "mousemove",
        onMouseMove
      );

      document.removeEventListener(
        "mouseup",
        onMouseUp
      );
    };

    document.addEventListener(
      "mousemove",
      onMouseMove
    );

    document.addEventListener(
      "mouseup",
      onMouseUp
    );
  };


 
  return (
    <div
      className={`resizable-table relative w-full min-w-0 max-w-full
        [&_[data-slot=table-container]]:!overflow-visible
        ${
          isSalesTable
            ? `overflow-auto overscroll-contain rounded-md border border-[#B8BDC3] bg-white shadow-sm
              [&_table]:!w-max [&_table]:!min-w-full [&_table]:border-collapse [&_table]:text-xs [&_table]:text-slate-700
              [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-20 [&_thead]:!bg-[#1f3a52]
              [&_thead_tr]:!bg-[#1f3a52] [&_thead_tr:hover]:!bg-[#1f3a52]
              [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:whitespace-nowrap [&_thead_th]:!bg-[#1f3a52] [&_thead_th]:px-3 [&_thead_th]:py-3 [&_thead_th]:text-left [&_thead_th]:text-[11px] [&_thead_th]:!font-normal [&_thead_th]:!text-white [&_thead_th]:border-r [&_thead_th]:border-b [&_thead_th]:border-[#AEB5BC]
              [&_thead_th:last-child]:border-r-0
              [&_tbody_td]:h-4 [&_tbody_td]:whitespace-nowrap [&_tbody_td]:px-3 [&_tbody_td]:!py-0 [&_tbody_td]:align-middle [&_tbody_td]:border-r [&_tbody_td]:border-b [&_tbody_td]:border-[#D5D9DD]
              [&_tbody_td_.h-8]:!h-5 [&_tbody_td_.h-7]:!h-5 [&_tbody_td_.h-6]:!h-5 [&_tbody_td_.w-6]:!w-5
              [&_tbody_td:last-child]:border-r-0
              [&_tbody_tr:last-child_td]:border-b-0
              [&_tbody_tr:hover]:bg-[#EDF5FC]
              ${disabled ? "opacity-80" : ""}`
            : `overflow-visible rounded-sm bg-transparent`
        }`}
      style={
        isSalesTable
          ? {
              height: 200,
              scrollbarWidth: "thin",
              scrollbarColor: "#94a3b8 #f1f5f9",
            }
          : undefined
      }
    >
      <Table
        className={`table-fixed border-collapse text-xs text-slate-700 ${
          isSalesTable
            ? ""
            : "[&_tbody_td]:!py-0.5 [&_tbody_td_.h-8]:!h-6 [&_tbody_td_.h-7]:!h-6 [&_tbody_td_.h-6]:!h-6"
        }`}
        style={{
          width: tableWidth,
          minWidth: "100%",
        }}
      >
        {/* Column widths */}
        <colgroup>
          {columns.map((col) => (
            <col
              key={col.key}
              style={{
                width:
                  columnWidths[col.key] ||
                  col.width ||
                  180,
              }}
            />
          ))}
        </colgroup>

        {/* Fixed / sticky header */}
        <TableHeader
          className="
            sticky
            top-0
            z-30
            bg-[#1f3a52]
          "
        >
          <TableRow
            className="
              bg-[#1f3a52]
              hover:bg-[#1f3a52]
            "
          >
            {columns.map((col) => (
              <TableHead
                key={col.key}
                className={`
                  sticky
                  top-0
                  z-30
                  h-4
                  whitespace-nowrap
                  bg-[#1f3a52]
                  px-3
                  py-2
                  text-left
                  text-[11px]
                  font-normal
                  text-[#465fff]
                  ${col.className || ""}
                `}
              >
                <div className="relative flex items-center pr-2">
                  <span className="truncate">
                    {col.title} 
                  </span>

                  {/* Resize handle */}
                  <div
                    onMouseDown={(e) =>
                      startResize(e, col.key)
                    }
                    className="
                      absolute
                      right-[-12px]
                      top-[-8px]
                      z-40
                      h-4
                      w-1
                      cursor-col-resize
                      select-none
                      hover:bg-[#465fff]
                    "
                  />
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>

        {/* Scrollable table content */}
        <TableBody>
          {data.length === 0 ? (
            <TableRow className="bg-transparent hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                className="h-12 text-left text-slate-500"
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
                className={
                  isSalesTable
                    ? `h-4 hover:bg-[#EDF5FC] ${rowClassName?.(row, index) || ""}`
                    : `h-4 !bg-transparent hover:!bg-transparent even:!bg-transparent even:hover:!bg-transparent ${rowClassName?.(row, index) || ""}`
                }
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
