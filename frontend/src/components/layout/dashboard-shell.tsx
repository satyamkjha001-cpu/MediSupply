"use client";

import { useState } from "react";
import type { NavItem } from "@/config/navigation";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";

export interface DashboardShellProps {
  navItems: NavItem[];
  title?: string;
  children: React.ReactNode;
}

export function DashboardShell({
  navItems,
  title,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        items={navItems}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={title}
          mobileOpen={mobileOpen}
          onMenuToggle={() => setMobileOpen((prev) => !prev)}
        />
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-screen-2xl flex-1 flex-col p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
