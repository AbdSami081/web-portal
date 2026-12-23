import Image from "next/image";
import { AppSidebar } from "@/components/app-sidebar";
import HeaderNav from "@/components/header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { RouteGuard } from "@/components/route-guard";
import { NotificationProvider } from "@/context/NotificationContext";
import { BranchSelectionModal } from "@/components/shared/BranchSelectionModal";
import { RelationshipMapRouteWatcher } from "@/components/shared/RelationshipMapRouteWatcher";
import logoImage from "@/public/assets/logo.png";
import { VersionBadge } from "@/components/version-badge";
import { DowntimeBanner } from "@/components/shared/DowntimeBanner";

const DashboardLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <SidebarProvider>
      <DowntimeBanner />
      <RelationshipMapRouteWatcher />
      <AppSidebar />
      <SidebarInset className="flex flex-col min-h-0 overflow-hidden bg-canvas">
        <NotificationProvider>
          <HeaderNav />
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <RouteGuard>
              {children}
            </RouteGuard>
          </div>
          <footer className="shrink-0 bg-canvas px-4 py-1.5 text-[13px] font-medium tracking-wide text-zinc-500">
            <div className="flex items-center justify-end gap-1.5">
              <VersionBadge className="mr-1" />
              <span>Powered by</span>
              <Image src={logoImage} alt="Logo" className="h-3 w-auto object-contain" />
            </div>
          </footer>
        </NotificationProvider>
      </SidebarInset>
      <BranchSelectionModal />
    </SidebarProvider>
  );
};

export default DashboardLayout;
