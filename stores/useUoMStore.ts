import { create } from "zustand";
import { getUOMs, getUOMsByGroup, getUoMGroups } from "@/api+/sap/master-data/uom/index";

export interface UoM {
  AbsEntry: number;
  Code: string;
  Name: string;
}

export interface UoMGroup {
  AbsEntry: number;
  GroupName: string;
}

interface UoMStore {
  uoms: UoM[];
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;
  uomsByGroup: Record<number, UoM[]>;
  loadingGroups: Record<number, boolean>;
  groups: UoMGroup[];
  isGroupsLoading: boolean;
  isGroupsLoaded: boolean;
  loadUoMs: () => Promise<void>;
  loadUoMsByGroup: (ugpEntry: number) => Promise<UoM[]>;
  loadUoMGroups: () => Promise<void>;
  getUoMName: (code: string | number | null | undefined) => string;
  getUoMGroupName: (ugpEntry: number | null | undefined) => string;
  reset: () => void;
}

export const useUoMStore = create<UoMStore>((set, get) => ({
  uoms: [],
  isLoading: false,
  isLoaded: false,
  error: null,
  uomsByGroup: {},
  loadingGroups: {},
  groups: [],
  isGroupsLoading: false,
  isGroupsLoaded: false,

  loadUoMs: async () => {
    const state = get();
    if (state.isLoaded || state.isLoading) {
      console.log("[UoM] Data already loaded or loading in progress");
      return;
    }

    console.log("[UoM] Starting to load UoM master data...");
    set({ isLoading: true, error: null });
    try {
      const data = await getUOMs();
      set({ uoms: data, isLoaded: true, isLoading: false });
    } catch (error: any) {
      const errorMsg = error?.message || "Failed to load UoMs";
      console.error("[UoM] Error loading UoM data:", errorMsg);
      set({ error: errorMsg, isLoading: false });
    }
  },

  loadUoMsByGroup: async (ugpEntry: number) => {
    const state = get();
    if (state.uomsByGroup[ugpEntry]) {
      return state.uomsByGroup[ugpEntry];
    }
    if (state.loadingGroups[ugpEntry]) {
      return [];
    }

    set({ loadingGroups: { ...get().loadingGroups, [ugpEntry]: true } });
    try {
      const data = await getUOMsByGroup(ugpEntry);
      set({
        uomsByGroup: { ...get().uomsByGroup, [ugpEntry]: data },
        loadingGroups: { ...get().loadingGroups, [ugpEntry]: false },
      });
      return data;
    } catch (error: any) {
      set({ loadingGroups: { ...get().loadingGroups, [ugpEntry]: false } });
      return [];
    }
  },

  loadUoMGroups: async () => {
    const state = get();
    if (state.isGroupsLoaded || state.isGroupsLoading) return;

    set({ isGroupsLoading: true });
    try {
      const data = await getUoMGroups();
      set({ groups: data, isGroupsLoaded: true, isGroupsLoading: false });
    } catch (error) {
      set({ isGroupsLoading: false });
    }
  },

  getUoMGroupName: (ugpEntry: number | null | undefined) => {
    if (ugpEntry === null || ugpEntry === undefined || ugpEntry < 0) return "";
    const group = get().groups.find((g) => g.AbsEntry === ugpEntry);
    return group?.GroupName || "";
  },

  getUoMName: (code: string | number | null | undefined) => {
    if (code === undefined || code === null) return "";

    const state = get();
    const codeStr = String(code).trim();
    if (!codeStr || codeStr === "-1" || codeStr.toLowerCase() === "manual") return "";

    let uom = state.uoms.find(u => u.Code === codeStr || (u.Code && String(u.Code).trim() === codeStr));

    if (!uom) {
      uom = state.uoms.find(u => String(u.AbsEntry) === codeStr || u.AbsEntry === code);
    }

    const result = uom?.Name?.trim() || "";
    if (result.toLowerCase() === "manual") return "";
    
    if (!uom && state.uoms.length > 0) {
      console.warn(`[UoM] No match found for code: ${code}`);
    }
    return result;
  },

  reset: () => {
    console.log("[UoM] Resetting UoM store");
    set({ uoms: [], isLoaded: false, isLoading: false, error: null, groups: [], isGroupsLoaded: false, isGroupsLoading: false });
  },
}));
