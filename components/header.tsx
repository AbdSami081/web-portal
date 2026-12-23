"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { FilePlus2, Search, Package, ShoppingCart, Factory, ClipboardList, BadgeDollarSign, LayoutDashboardIcon, ShieldCheck, Settings, FileText, BarChart2, Bell } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import Link from "next/link";
import { useAuth } from "@/context/authContext";
import { useNotifications } from "@/context/NotificationContext";
import { SERVER_MENUS } from "@/lib/menu-data"
import { HEADER_ICON_BUTTON_CLASS } from "@/components/header-icon-button";

const ICON_MAP: Record<string, any> = {
  "LayoutDashboardIcon": LayoutDashboardIcon,
  "BadgeDollarSign": BadgeDollarSign,
  "Package": Package,
  "Factory": Factory,
  "ShoppingCart": ShoppingCart,
  "ClipboardList": ClipboardList,
  "FileText": FileText,
  "ShieldCheck": ShieldCheck,
  "Settings": ShieldCheck,
  "BarChart2": BarChart2
};

const HeaderNav = () => {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const allowed = user?.allowedModules?.map(m => m.toLowerCase()) || [];
  const isAllAllowed = allowed.includes("all");

  const suggestions = useMemo(() => {
    const flatList: any[] = [];

    SERVER_MENUS.forEach(menu => {
      const parentIcon = menu.iconName ? ICON_MAP[menu.iconName] : Package;

      if (menu.items) {
        menu.items.forEach(item => {
          if (isAllAllowed || allowed.includes(item.id.toLowerCase())) {
            flatList.push({
              id: item.id,
              label: item.title,
              href: item.url,
              icon: parentIcon // Use parent module icon for sub-items
            });
          }
        });
      } else {
        if (menu.url !== "#" && (isAllAllowed || allowed.includes(menu.id.toLowerCase()))) {
          flatList.push({
            id: menu.id,
            label: menu.title,
            href: menu.url,
            icon: parentIcon
          });
        }
      }
    });

    return flatList.filter(s => s.label.toLowerCase().includes(search.toLowerCase()));
  }, [search, allowed, isAllAllowed]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      <header className="fixed w-full flex h-14 shrink-0 items-center gap-2 border-b-2 border-b-[#D9A521] bg-[#1f3a52] text-white top-0 z-50 shadow-sm">
        <div className="flex items-center gap-4 px-4 w-full">
          <div className="flex items-center gap-2">
            <SidebarTrigger className={`-ml-1 ${HEADER_ICON_BUTTON_CLASS}`} />
            <Separator orientation="vertical" className="h-4 bg-white/15" />
          </div>

          <div className="flex items-center gap-2 flex-1 relative" ref={containerRef}>
            <div className="relative w-full max-w-sm group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CBFD3] transition-colors" />
              <Input
                placeholder="Search documents..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                className="pl-9 h-9 w-full border border-[#4F738B] !bg-[#294F64] dark:!bg-[#294F64] text-[#E9FFFF] rounded-md transition-all hover:border-[#4F738B] focus:!bg-[#294F64] focus:border-[#4F738B] focus:ring-0 focus-visible:border-[#4F738B] focus-visible:ring-0 placeholder:text-[#8CB1C4]"
              />
              {showSuggestions && search.length > 0 && (
                <div className="absolute top-full left-0 w-full mt-1 bg-white border border-zinc-200 rounded-md shadow-lg z-50 animate-in fade-in zoom-in-95 duration-200">
                  <Command className="rounded-md">
                    <CommandList className="max-h-[300px]">
                      <CommandEmpty>No documents found.</CommandEmpty>
                      <CommandGroup heading="Quick Access">
                        {suggestions.map((item: any) => (
                          <CommandItem key={item.href} className="p-0">
                            <Link
                              href={item.href}
                              className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-zinc-100"
                              onClick={() => setShowSuggestions(false)}
                            >
                              <item.icon className="h-4 w-4 text-zinc-500" />
                              <span>{item.label}</span>
                            </Link>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </div>
              )}
            </div>

            {/* Action buttons — immediately right of search */}
            <div className="flex items-center gap-1 shrink-0">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" asChild className={`relative h-9 w-9 rounded-lg transition-colors ${HEADER_ICON_BUTTON_CLASS}`}>
                      <Link href="/dashboard/messages">
                        <Bell className="h-5 w-5" />
                        {unreadCount > 0 && (
                          <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                          </span>
                        )}
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Messages & Alerts</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <div id="header-action-container" className="flex gap-1" />
            </div>
          </div>
        </div>
      </header>
    </>
  );
};

export default HeaderNav;
