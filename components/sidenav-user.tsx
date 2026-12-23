"use client";
import React from "react";

import { LogOut } from "lucide-react";

import { SidebarMenu, SidebarMenuItem, useSidebar } from "./ui/sidebar";
import { useAuth } from "@/context/authContext";

export function NavUser() {
  const { isMobile } = useSidebar();
  const { user, logout } = useAuth();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="group/user w-full h-12 rounded-lg bg-white/5 hover:bg-white/10 transition-all flex items-center px-3 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:justify-center">
          <div className="relative size-8 shrink-0">
            <div className="size-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-xs">
              {user?.userName?.charAt(0).toUpperCase() || "U"}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-400 border-2 border-[#0f172a]" />
          </div>
          <div className="flex flex-col text-left text-sm leading-tight ml-3 group-data-[collapsible=icon]:ml-0 flex-1 min-w-0 overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate font-bold text-white">{user?.userName || "User"}</span>
            <span className="truncate text-[10px] text-emerald-400 font-semibold uppercase tracking-widest">Active</span>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Log out"
            title="Log out"
            className="ml-1 flex h-8 w-0 shrink-0 items-center justify-center overflow-hidden rounded-md text-slate-300 opacity-0 transition-all duration-200 group-hover/user:w-8 group-hover/user:opacity-100 hover:bg-red-500/20 hover:text-red-300 group-data-[collapsible=icon]:hidden"
          >
            <LogOut className="size-4 shrink-0" />
          </button>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
