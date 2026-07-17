"use client";

import * as React from "react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Settings,
  Menu,
  X,
  Brain,
  LogOut,
  ChevronDown,
  User,
} from "lucide-react";
import { OrgSwitcherPlaceholder } from "@/components/ui/org-switcher-placeholder";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { cn } from "@/lib/utils";

interface SidebarLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const sidebarLinks: SidebarLink[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "AI Chat", href: "/dashboard/chat", icon: Brain },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

function UserDropdown() {
  const { data: session } = useSession();
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut({ redirect: false });
    router.push("/login");
  };

  const name = session?.user?.name || "User";
  const email = session?.user?.email || "";
  const image = session?.user?.image;
  const initials = name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        id="user-menu-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 w-full overflow-hidden group"
      >
        <div className="shrink-0">
          {image ? (
            <img src={image} alt={name} className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-green-700 flex items-center justify-center text-white text-xs font-bold">
              {initials}
            </div>
          )}
        </div>
        <div className="flex-1 truncate text-left">
          <div className="text-xs font-medium text-foreground/95 truncate">{name}</div>
          <div className="text-3xs text-muted-foreground/60 truncate">{email}</div>
        </div>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-2 z-50 overflow-hidden rounded-xl border border-border/80 bg-zinc-950 p-1 shadow-xl animate-in fade-in slide-in-from-bottom-1 duration-100">
          <div className="px-3 py-2 border-b border-border/40 mb-1">
            <div className="text-xs font-semibold text-foreground/90 truncate">{name}</div>
            <div className="text-3xs text-muted-foreground/60 truncate">{email}</div>
          </div>
          <button
            onClick={() => { setIsOpen(false); router.push("/dashboard/settings"); }}
            className="flex items-center w-full px-3 py-2 text-xs text-zinc-400 rounded-lg hover:bg-secondary/70 transition-colors text-left gap-2"
          >
            <User className="w-3.5 h-3.5" /> Profile & Settings
          </button>
          <button
            id="sign-out-btn"
            onClick={handleSignOut}
            className="flex items-center w-full px-3 py-2 text-xs text-rose-400 hover:text-rose-300 rounded-lg hover:bg-rose-950/30 transition-colors text-left gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      )}
    </div>
  );
}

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
        <div className="p-4 border-t border-border">
          <UserDropdown />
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
          <div className="flex items-center space-x-4">
            <NotificationBell />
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
