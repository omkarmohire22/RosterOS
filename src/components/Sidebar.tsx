"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutDashboard, Calendar, AlertCircle, Database, Zap, ChevronRight } from "lucide-react";
import { Suspense } from "react";

interface SidebarProps {
  errorCount?: number;
  isOpen?: boolean;
  onClose?: () => void;
}

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/roster?tab=grid", label: "Roster Grid", icon: Calendar },
  { href: "/roster?tab=issues", label: "Issues", icon: AlertCircle, badge: true },
  { href: "/data", label: "Data", icon: Database },
  { href: "/changes", label: "Change Simulator", icon: Zap },
];

function SidebarContent({ errorCount = 0, isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "grid";

  const isLinkActive = (link: typeof links[0]) => {
    // Dashboard
    if (link.href === "/") return pathname === "/";
    
    // Roster with tabs
    if (link.href.includes("?tab=")) {
      const tab = new URL(link.href, "http://localhost").searchParams.get("tab") || "grid";
      return pathname === "/roster" && currentTab === tab;
    }
    
    // Other pages
    return pathname === link.href;
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-200 bg-white h-screen sticky top-0">
        <div className="p-6 border-b border-slate-200">
          <Link href="/" className="font-bold text-lg tracking-tight flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">
              R
            </div>
            <span className="text-slate-900">
              Roster<span className="text-indigo-600">OS</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-2">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = isLinkActive(link);
            const hasError = link.badge && errorCount > 0;

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors relative group ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 border-l-4 border-indigo-600"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon size={20} />
                <span className="font-medium text-sm">{link.label}</span>
                {hasError && (
                  <span className="ml-auto px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">
                    {errorCount}
                  </span>
                )}
                {isActive && <ChevronRight size={16} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500">
          <p className="mb-1 font-semibold">RosterOS</p>
          <p>Deterministic scheduler with live validation</p>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {isOpen && (
        <div className="md:hidden fixed left-0 top-16 w-64 bg-white border-r border-slate-200 h-[calc(100vh-64px)] z-20 shadow-lg">
          <nav className="p-4 space-y-2">
            {links.map((link) => {
              const Icon = link.icon;
              const isActive = isLinkActive(link);
              const hasError = link.badge && errorCount > 0;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 border-l-4 border-indigo-600"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={20} />
                  <span className="font-medium text-sm">{link.label}</span>
                  {hasError && (
                    <span className="ml-auto px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">
                      {errorCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <Suspense fallback={<div className="hidden md:flex w-64 border-r border-slate-200 bg-white" />}>
      <SidebarContent {...props} />
    </Suspense>
  );
}
