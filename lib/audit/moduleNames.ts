import { SERVER_MENUS, MenuItem } from "@/lib/menu-data";

function buildModuleNameMap(): Record<string, string> {
  const map: Record<string, string> = {};

  const walk = (items: MenuItem[]) => {
    items.forEach((item) => {
      map[item.id.toLowerCase()] = item.title;
      if (item.items?.length) {
        walk(item.items);
      }
    });
  };

  walk(SERVER_MENUS);
  return map;
}

const MODULE_NAME_MAP = buildModuleNameMap();

export function resolveModuleName(id: string | undefined | null): string {
  if (!id) return "";
  return MODULE_NAME_MAP[id.toLowerCase()] || id;
}
