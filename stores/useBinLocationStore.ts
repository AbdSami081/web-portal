import { create } from "zustand";
import { getBinLocations, BinLocation } from "@/api+/sap/master-data/bin-locations";

interface BinLocationStore {
  bins: BinLocation[];
  isLoading: boolean;
  isLoaded: boolean;
  loadBinLocations: () => Promise<void>;
}

export const useBinLocationStore = create<BinLocationStore>((set, get) => ({
  bins: [],
  isLoading: false,
  isLoaded: false,

  loadBinLocations: async () => {
    const state = get();
    if (state.isLoaded || state.isLoading) return;

    set({ isLoading: true });
    try {
      const data = await getBinLocations();
      set({ bins: data, isLoaded: true, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
    }
  },
}));
