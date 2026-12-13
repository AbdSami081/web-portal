import apiClient from "@/lib/apiClient";

interface SapUser {
  InternalKey: number;
  UserName?: string;
  UserCode?: string;
}

let cachedMap: Map<number, string> | null = null;
let pendingLoad: Promise<Map<number, string>> | null = null;

async function loadUserNameMap(): Promise<Map<number, string>> {
  if (cachedMap) return cachedMap;
  if (!pendingLoad) {
    pendingLoad = apiClient
      .get("api/Documents/users/names")
      .then((res) => {
        const raw = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const users: SapUser[] = raw?.value ?? [];
        const map = new Map<number, string>();
        users.forEach((u) => {
          if (u.InternalKey !== undefined && u.InternalKey !== null) {
            map.set(u.InternalKey, u.UserName || u.UserCode || "");
          }
        });
        cachedMap = map;
        return map;
      })
      .catch((error) => {
        console.error("Failed to load user names for Originator column:", error);
        pendingLoad = null;
        return new Map<number, string>();
      });
  }
  return pendingLoad;
}

export async function getUserName(userSign?: number | null): Promise<string> {
  if (userSign === undefined || userSign === null || userSign < 0) return "";
  const map = await loadUserNameMap();
  return map.get(userSign) || "";
}

export async function resolveUserNames<T extends { UserSign?: number | null }>(
  rows: T[],
  targetKey: string = "OriginatorName"
): Promise<(T & Record<string, string>)[]> {
  const map = await loadUserNameMap();
  return rows.map((row) => ({
    ...row,
    [targetKey]: (row.UserSign !== undefined && row.UserSign !== null && row.UserSign >= 0
      ? map.get(row.UserSign)
      : "") || "",
  }));
}

export function clearUserNameCache() {
  cachedMap = null;
  pendingLoad = null;
}
