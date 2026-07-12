"use client";

import * as React from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { 
  LayoutDashboard, 
  Settings, 
  Menu,
  X
} from "lucide-react";
import { OrgSwitcherPlaceholder } from "@/components/ui/org-switcher-placeholder";
import { cn } from "@/lib/utils";

interface SidebarLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const sidebarLinks: SidebarLink[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex font-sans">
      {/* Mobile sidebar backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside className={cn(
        "fixed md:sticky top-0 left-0 z-40 w-64 h-screen border-r border-border bg-card flex flex-col transition-transform duration-300 md:translate-x-0 shrink-0 text-left select-none",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Sidebar Header */}
        <div className="h-16 border-b border-border flex items-center justify-between px-4">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-gradient-to-br from-primary to-emerald-700 text-white font-bold text-sm">
              B
            </div>
            <span className="font-bold text-sm tracking-tight text-foreground/90">
              BOLMEET <span className="text-primary font-extrabold text-[10px]">WORKSPACE</span>
            </span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 rounded hover:bg-secondary md:hidden"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Organization Switcher Area */}
        <div className="p-3">
          <OrgSwitcherPlaceholder />
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {sidebarLinks.map((link) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;
            return (
              <NextLink
                key={link.href}
                href={link.href}
                onClick={() => setIsSidebarOpen(false)}
                className={cn(
                  "flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors group",
                  isActive 
                    ? "bg-primary/10 text-primary border border-primary/20" 
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60 border border-transparent"
                )}
              >
                <Icon className={cn("w-4.5 h-4.5 mr-3 transition-colors", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                <span>{link.label}</span>
              </NextLink>
            );
          })}
        </nav>

        {/* Sidebar Footer / User Profile widget */}
        <div className="p-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold text-muted-foreground">
              U
            </div>
            <div className="truncate text-left">
              <div className="text-xs font-medium text-foreground/95 truncate">Default User</div>
              <div className="text-3xs text-muted-foreground/60 truncate">user@bolmeet.ai</div>
            </div>
          </div>
          <div className="shrink-0 flex items-center">
            <UserButton />
          </div>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30">
          <div className="flex items-center space-x-3 md:space-x-0">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-1.5 rounded hover:bg-secondary md:hidden"
            >
              <Menu className="w-5 h-5 text-muted-foreground" />
            </button>
            <div className="hidden sm:flex items-center space-x-2 text-xs text-muted-foreground">
              <span>Workspace</span>
              <span>/</span>
              <span className="text-foreground/80 font-medium">Dashboard</span>
            </div>
          </div>
        </header>

        {/* Dashboard Pages Context container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
