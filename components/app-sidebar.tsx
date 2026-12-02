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
import { Activity as ActivityIcon, BadgeDollarSign, BarChart2, Factory, FileText, LayoutDashboardIcon, Package, Settings, ShieldCheck, ShoppingCart, Users, LucideIcon } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  "LayoutDashboardIcon": LayoutDashboardIcon,
  "BadgeDollarSign": BadgeDollarSign,
  "Package": Package,
  "Factory": Factory,
  "FileText": FileText,
  "ShieldCheck": ShieldCheck,
  "Activity": ActivityIcon,
  "ShoppingCart": ShoppingCart,
  "Settings": Settings,
  "BarChart2": BarChart2,
  "Users": Users,
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { accessToken, user, isPermissionsLoading } = useAuth();
  const [menuItems, setMenuItems] = useState<any[]>([]);

  useEffect(() => {
    async function loadMenu() {
      if (isPermissionsLoading) {
        setMenuItems([]);
        return;
      }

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
      } else {
        setMenuItems([]);
      }
    }
    loadMenu();
  }, [accessToken, user, isPermissionsLoading]);

  return (
    <Sidebar collapsible="icon" variant="sidebar" {...props} className="bg-black">
      <SidebarHeader className="group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:pt-2">
        <SidebarMenu className="group-data-[collapsible=icon]:p-0">
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-white/5 active:bg-white/10 transition-all py-6 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:h-16">
              <Link href="/dashboard" className="flex items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
                <div className="flex flex-col text-left leading-none ml-4 group-data-[collapsible=icon]:hidden overflow-hidden">
                  <span className="font-bold text-white tracking-tight text-xl truncate">
                    {(user?.companyName || user?.companyDB || "Company")}
                  </span>
                  <div className="h-[2px] w-8 bg-white/60 my-1" />
                  <span className="text-[9px] text-slate-400 font-black tracking-widest opacity-80 leading-none truncate">
                    {user?.companyDB || "—"}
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
