"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, X } from "lucide-react";
import type { NavItem } from "@/config/navigation";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  items: NavItem[];
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ items, mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const navContent = (
    <div className="flex h-full flex-col bg-[#0f2942] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-700/60 px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5 text-white">
          <ShieldCheck className="h-5 w-5 text-teal-400" />
          <span className="text-base font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              item.href !== "/admin" &&
              pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-teal-600/20 text-teal-300"
                  : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-700/60 px-4 py-3 text-xs text-slate-400">
        B2B Pharma Procurement
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{navContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={onClose}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
