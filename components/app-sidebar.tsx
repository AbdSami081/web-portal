"use client"
import Link from "next/link";
import Image from "next/image";
import logoImage from "@/public/assets/logo.png";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "./ui/sidebar";
import { Company, UserInfo } from "@/Constants";
import { NavMain } from "./nav-main";
import { NavUser } from "./sidenav-user"
import { useAuth } from "@/context/authContext";
import { useEffect, useState } from "react";
import { getFilteredMenu } from "@/actions/menu";
import { BadgeDollarSign, BarChart2, Factory, FileText, Landmark, LayoutDashboardIcon, LayoutTemplate, Package, ScrollText, Settings, ShieldCheck, ShoppingCart, Users, LucideIcon } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  "LayoutDashboardIcon": LayoutDashboardIcon,
  "BadgeDollarSign": BadgeDollarSign,
  "Package": Package,
  "Factory": Factory,
  "FileText": FileText,
  "ShieldCheck": ShieldCheck,
  "ShoppingCart": ShoppingCart,
  "Settings": Settings,
  "BarChart2": BarChart2,
  "Users": Users,
  "ScrollText": ScrollText,
  "LayoutTemplate": LayoutTemplate,
  "Landmark": Landmark,
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { accessToken, user } = useAuth();
  const [menuItems, setMenuItems] = useState<any[]>([]);

  useEffect(() => {
    async function loadMenu() {
      if (accessToken && user) {
        try {
          const filtered = await getFilteredMenu(accessToken, user.allowedModules, user.isSuperAdmin);

          const userAllowedLower = (user.allowedModules || []).map((m: string) => m.toLowerCase());

          const mapped = filtered
            .filter(item => {
              if (item.url === "#" && item.title === "Administration") {
                if (user.isSuperAdmin) return true;
                if (userAllowedLower.includes("all")) return true;
                if (item.id && userAllowedLower.includes(item.id.toLowerCase())) return true;
                return item.items?.some(
                  (child: any) => child.id && userAllowedLower.includes(child.id.toLowerCase())
                ) ?? false;
              }
              return true;
            })
            .map(item => ({
              ...item,
              icon: item.iconName ? ICON_MAP[item.iconName] : undefined
            }));
          setMenuItems(mapped);
        } catch (error) {
          console.error("Failed to load menu", error);
        }
      }
    }
    loadMenu();
  }, [accessToken, user]);

  return (
    <Sidebar collapsible="icon" variant="sidebar" {...props}>
      <SidebarHeader className="group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:pt-2">
        <SidebarMenu className="group-data-[collapsible=icon]:p-0">
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-white/5 active:bg-white/10 transition-all h-14 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:h-14">
              <Link href="/dashboard" className="flex items-center gap-3 px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-white/10 border border-white/15 text-white font-bold text-sm">
                  {(user?.companyName || user?.companyDB || "S").charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col text-left leading-tight group-data-[collapsible=icon]:hidden overflow-hidden">
                  <span className="font-bold text-white text-[15px] truncate">
                    {(user?.companyName || user?.companyDB || "Company")}
                  </span>
                  <span className="text-[11px] text-slate-400 truncate">
                    {user?.companyDB || "Company database"}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={menuItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
