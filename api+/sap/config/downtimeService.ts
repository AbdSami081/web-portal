import apiClient from "@/lib/apiClient";

export interface DowntimeSettings {
  Enabled: boolean;
  ScheduledAt?: string | null;
  Message?: string | null;
}

const DEFAULT_SETTINGS: DowntimeSettings = { Enabled: false, ScheduledAt: null, Message: null };

export const getDowntimeSettings = async (): Promise<DowntimeSettings> => {
  try {
    const res = await apiClient.get<DowntimeSettings>("api/AppSettings/Downtime");
    return res.data ?? DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};
