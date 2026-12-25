"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardList,
  FileText,
  Handshake,
  LayoutDashboard,
  Package,
  Settings,
  ShieldCheck,
  Shield,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { NavItem } from "@/config/navigation";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export interface SidebarProps {
  items: NavItem[];
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ items, mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, isLoggingOut, logoutError } = useAuth();

  const handleLogout = async () => {
    const loggedOut = await logout();
    if (loggedOut) {
      onClose?.();
      router.replace("/login");
    }
  };

  useEffect(() => {
    if (!mobileOpen || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onClose]);

  const groupedItems = items.reduce<Array<{ section: string; items: NavItem[] }>>(
    (groups, item) => {
      const section = item.section ?? "Navigation";
      const group = groups.find((candidate) => candidate.section === section);
      if (group) group.items.push(item);
      else groups.push({ section, items: [item] });
      return groups;
    },
    []
  );

  // Only the most specific matching item is highlighted.
  const activeHref = items
    .map((item) => item.href)
    .filter(
      (href) =>
        pathname === href ||
        (href !== "/dashboard" &&
          href !== "/admin" &&
          pathname.startsWith(`${href}/`))
    )
    .sort((a, b) => b.length - a.length)[0];

  const navContent = (navigationId: string) => (
    <div className="flex h-full flex-col bg-[#102a43] text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/15">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 text-teal-300" />
          </span>
          <span className="text-base font-bold tracking-tight">{APP_NAME}</span>
        </Link>
      </div>

      <nav
        id={navigationId}
        aria-label="Primary navigation"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {groupedItems.map((group) => (
          <div key={group.section}>
            <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              {group.section}
            </h2>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const isActive = item.href === activeHref;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300",
                        isActive
                          ? "bg-teal-400/15 text-teal-200"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      <NavigationIcon label={item.label} />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-3 py-4">
        {logoutError && (
          <p className="mb-2 px-2 text-xs leading-5 text-red-300" role="alert">
            {logoutError.message}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          {isLoggingOut
            ? "Logging out..."
            : logoutError
              ? "Retry logout"
              : "Logout"}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Workspace sidebar"
        className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block"
      >
        {navContent("desktop-primary-navigation")}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <aside
            aria-label="Mobile workspace navigation"
            className="h-full w-72 max-w-[85vw] shrink-0 shadow-2xl"
          >
            {navContent("primary-navigation")}
          </aside>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="flex-1 cursor-default bg-slate-950/50"
          />
        </div>
      )}
    </>
  );
}

const navigationIcons: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  Organizations: Building2,
  Products: Package,
  Buyers: Users,
  Suppliers: Truck,
  RFQs: ClipboardList,
  Quotations: FileText,
  Orders: ShoppingCart,
  Documents: FileText,
  NDA: Handshake,
  Administration: Shield,
  "Admin Overview": LayoutDashboard,
  Verifications: ShieldCheck,
  Users,
  "Audit Logs": ClipboardList,
  Integrations: Handshake,
  Settings,
};

function NavigationIcon({ label }: { label: string }) {
  const Icon = navigationIcons[label] ?? FileText;
  return <Icon aria-hidden="true" className="h-4 w-4 shrink-0 opacity-80" />;
}
