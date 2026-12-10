

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { getDocumentUDFs } from "@/api+/sap/master-data";
import {
  getMasterTable,
  getMasterLineTable
} from "@/types/master/DocumentTables";

interface UDF {
  Name: string;
  Description: string;
  DefaultValue: string | null;
  FieldID: number;
  Type: string;
  SubType: string;
  ValidValuesMD: {
    Value: string;
    Description: string;
  }[];
}

interface UDFStore {
  definitions: Record<number, UDF[]>;
  isLoading: Record<number, boolean>;
  // Which SAP table definitions[docType] actually came from. docType alone
  // can be ambiguous (DownPaymentRequest/APDownPaymentInvoice both 204,
  // PurchaseRequests/APDownPaymentRequest both 1470000113 - see
  // getMasterTable's pathname handling) - without this, navigating from one
  // colliding page to the other in the same session would reuse the first
  // page's cached (wrong) UDF list instead of refetching for the new table.
  resolvedTableByDocType: Record<number, string>;

  lineDefinitions: Record<number, UDF[]>;
  lineLoading: Record<number, boolean>;

  fetchDefinitions: (docType: number, force?: boolean, pathname?: string) => Promise<void>;
  fetchLineDefinitions: (docType: number, force?: boolean) => Promise<void>;
}

const extractUdfPage = (result: unknown): { items: UDF[]; nextLink: string | null } => {
  if (Array.isArray(result)) {
    return { items: result as UDF[], nextLink: null };
  }
  const obj = result as any;
  return {
    items: obj?.value ?? obj?.[0]?.values ?? [],
    nextLink: obj?.["@odata.nextLink"] ?? null,
  };
};

const fetchAllUdfPages = async (tableName: string): Promise<UDF[]> => {
  const all: UDF[] = [];
  let skip = 0;
  let nextLink: string | null = null;

  do {
    const result = await getDocumentUDFs(tableName, skip);
    const page = extractUdfPage(result);
    all.push(...page.items);
    nextLink = page.nextLink;
    skip += 20;
  } while (nextLink);

  return all;
};

export const useUDFStore = create<UDFStore>()(
  devtools((set, get) => ({
    definitions: {},
    isLoading: {},
    resolvedTableByDocType: {},

    lineDefinitions: {},
    lineLoading: {},

    fetchDefinitions: async (docType, force = false, pathname = "") => {
      const tableName = getMasterTable(docType, pathname);
      const staleForDocType = get().resolvedTableByDocType[docType] !== undefined
        && get().resolvedTableByDocType[docType] !== tableName;

      if (
        !force &&
        !staleForDocType &&
        (get().definitions[docType] || get().isLoading[docType])
      ) return;

      set((state) => ({
        isLoading: {
          ...state.isLoading,
          [docType]: true
        }
      }));

      try {
        const data = await fetchAllUdfPages(tableName);

        set((state) => ({
          definitions: {
            ...state.definitions,
            [docType]: data
          },
          resolvedTableByDocType: {
            ...state.resolvedTableByDocType,
            [docType]: tableName
          },
          isLoading: {
            ...state.isLoading,
            [docType]: false
          }
        }));
      } catch (error) {
        console.error(
          `Failed to fetch UDF definitions for docType ${docType}:`,
          error
        );

        set((state) => ({
          isLoading: {
            ...state.isLoading,
            [docType]: false
          }
        }));
      }
    },

    fetchLineDefinitions: async (docType, force = false) => {
      if (
        !force &&
        (get().lineDefinitions[docType] ||
          get().lineLoading[docType])
      ) return;

      const lineTable = getMasterLineTable(docType);

      if (!lineTable) {
        set((state) => ({
          lineDefinitions: {
            ...state.lineDefinitions,
            [docType]: []
          }
        }));
        return;
      }

      set((state) => ({
        lineLoading: {
          ...state.lineLoading,
          [docType]: true
        }
      }));

      try {
        const data = await fetchAllUdfPages(lineTable);

        set((state) => ({
          lineDefinitions: {
            ...state.lineDefinitions,
            [docType]: data
          },
          lineLoading: {
            ...state.lineLoading,
            [docType]: false
          }
        }));
      } catch (error) {
        console.error(
          `Failed to fetch LINE UDF definitions for docType ${docType}:`,
          error
        );

        set((state) => ({
          lineLoading: {
            ...state.lineLoading,
            [docType]: false
          }
        }));
      }
    },
  }))
);
