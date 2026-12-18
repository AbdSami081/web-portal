// import { MenuItem, SERVER_MENUS } from "@/lib/menu-data";

// const DOCUMENT_MODULES = ["Sales", "Purchase", "Inventory", "Production", "Financials"] as const;

// const SHARED_OBJECT_CODES = new Set(["18", "59", "60", "204", "13"]);

// const DISTINCT_KEYS: Record<string, string> = {
//   "/dashboard/purchase/invoice/new": "18",
//   "/dashboard/purchase/reserve-invoice/new": "18R",
//   "/dashboard/sales/dp_request": "204",
//   "/dashboard/purchase/apdownpaymentinvoice": "204P",
//   "/dashboard/inventory/Good_Issue": "60",
//   "/dashboard/production/issue-for-production": "60P",
//   "/dashboard/inventory/good_receipt": "59",
//   "/dashboard/production/receipt-from-production": "59P",
//   "/dashboard/purchase/apdownpaymentrequest": "APDPR",
// };

// // export interface UicDocumentOption {
// //   key: string;
// //   title: string;
// //   module: string;
// //   url: string;
// //   objectCode?: string | number;
// // }
// export interface UicDocumentOption {
//   id: string;
//   key: string;
//   title: string;
//   module: string;
//   url: string;
//   objectCode?: string | number;
// }

// export function uicDocumentKey(url: string, objectCode?: string | number): string {
//   const mapped = DISTINCT_KEYS[url];
//   if (mapped) return mapped;
//   const code = objectCode == null || objectCode === "" ? "" : String(objectCode);
//   if (code && code.length <= 20 && !SHARED_OBJECT_CODES.has(code)) return code;
//   if (url) {
//     const slug = url.split("/").filter(Boolean).pop() ?? "";
//     const compact = slug.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
//     if (compact) return compact;
//   }
//   return code.slice(0, 20);
// }

// // function collect(items: MenuItem[], module: string, documents: UicDocumentOption[]) {
// //   for (const item of items) {
// //     if (item.allowFieldsAuth && item.url && item.url !== "#") {
// //       documents.push({
// //         key: uicDocumentKey(item.url, item.objectCode),
// //         title: item.title,
// //         module,
// //         url: item.url,
// //         objectCode: item.objectCode,
// //       });
// //     }
// //     if (item.items?.length) collect(item.items, module, documents);
// //   }
// // }
// function collect(
//   items: MenuItem[],
//   module: string,
//   documents: UicDocumentOption[],
//   allowedIds: Set<string>,
//   allowAll: boolean
// ) {
//   for (const item of items) {
//     if (
//       item.allowFieldsAuth &&
//       item.url &&
//       item.url !== "#" &&
//       (allowAll || allowedIds.has(item.id.toLowerCase()))
//     ) {
//       documents.push({
//         id: item.id,
//         key: uicDocumentKey(item.url, item.objectCode),
//         title: item.title,
//         module,
//         url: item.url,
//         objectCode: item.objectCode,
//       });
//     }

//     if (item.items?.length) {
//       collect(item.items, module, documents, allowedIds, allowAll);
//     }
//   }
// }

// // export function listCustomizableDocuments(): UicDocumentOption[] {
// //   const documents: UicDocumentOption[] = [];
// //   for (const menu of SERVER_MENUS) {
// //     if (!DOCUMENT_MODULES.includes(menu.title as (typeof DOCUMENT_MODULES)[number])) continue;
// //     collect(menu.items ?? [], menu.title, documents);
// //   }
// //   return documents;
// // }
// export function listCustomizableDocuments(
//   allowedModules?: string[] | null
// ): UicDocumentOption[] {
//   const documents: UicDocumentOption[] = [];

//   const allowedIds = new Set(
//     (allowedModules ?? []).map((id) => id.toLowerCase())
//   );

//   const allowAll = allowedIds.has("all");

//   if (!allowedIds.size) return [];

//   for (const menu of SERVER_MENUS) {
//     if (!DOCUMENT_MODULES.includes(menu.title as (typeof DOCUMENT_MODULES)[number])) {
//       continue;
//     }

//     collect(menu.items ?? [], menu.title, documents, allowedIds, allowAll);
//   }

//   return documents;
// }
// export function findCustomizableDocument(key: string): UicDocumentOption | undefined {
//   return listCustomizableDocuments().find((doc) => doc.key === key);
// }

import { MenuItem, SERVER_MENUS } from "@/lib/menu-data";

const DOCUMENT_MODULES = ["Sales", "Purchase", "Inventory", "Production", "Financials"] as const;

const SHARED_OBJECT_CODES = new Set(["18", "59", "60", "204", "13"]);

const DISTINCT_KEYS: Record<string, string> = {
  "/dashboard/purchase/invoice/new": "18",
  "/dashboard/purchase/reserve-invoice/new": "18R",
  "/dashboard/sales/reserve-invoice/new": "13R",
  "/dashboard/sales/dp_request": "204",
  "/dashboard/purchase/apdownpaymentinvoice": "204P",
  "/dashboard/inventory/Good_Issue": "60",
  "/dashboard/production/issue-for-production": "60P",
  "/dashboard/inventory/good_receipt": "59",
  "/dashboard/production/receipt-from-production": "59P",
  "/dashboard/purchase/apdownpaymentrequest": "APDPR",
};

export interface UicDocumentOption {
  id: string;
  key: string;
  title: string;
  module: string;
  url: string;
  objectCode?: string | number;
}

export function uicDocumentKey(
  url: string,
  objectCode?: string | number
): string {
  const mapped = DISTINCT_KEYS[url];
  if (mapped) return mapped;

  const code =
    objectCode == null || objectCode === ""
      ? ""
      : String(objectCode);

  if (code && code.length <= 20 && !SHARED_OBJECT_CODES.has(code)) {
    return code;
  }

  if (url) {
    const slug = url.split("/").filter(Boolean).pop() ?? "";
    const compact = slug.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);

    if (compact) return compact;
  }

  return code.slice(0, 20);
}

function collect(
  items: MenuItem[],
  module: string,
  documents: UicDocumentOption[],
  allowedIds: Set<string>,
  allowAll: boolean
) {
  for (const item of items) {
    if (
      item.allowFieldsAuth &&
      item.url &&
      item.url !== "#" &&
      (allowAll || allowedIds.has(item.id.toLowerCase()))
    ) {
      documents.push({
        id: item.id,
        key: uicDocumentKey(item.url, item.objectCode),
        title: item.title,
        module,
        url: item.url,
        objectCode: item.objectCode,
      });
    }

    if (item.items?.length) {
      collect(
        item.items,
        module,
        documents,
        allowedIds,
        allowAll
      );
    }
  }
}


export function listCustomizableDocuments(
  allowedModules?: string[] | null
): UicDocumentOption[] {
  const documents: UicDocumentOption[] = [];

  const allowedIds = new Set(
    (allowedModules ?? []).map((id) => id.toLowerCase())
  );

  const allowAll = allowedIds.has("all");

  if (!allowedIds.size) return [];

  for (const menu of SERVER_MENUS) {
    if (
      !DOCUMENT_MODULES.includes(
        menu.title as (typeof DOCUMENT_MODULES)[number]
      )
    ) {
      continue;
    }

    collect(
      menu.items ?? [],
      menu.title,
      documents,
      allowedIds,
      allowAll
    );
  }

  return documents;
}


export function findCustomizableDocument(
  key: string
): UicDocumentOption | undefined {
  return listCustomizableDocuments(["all"]).find(
    (doc) => doc.key === key
  );
}
