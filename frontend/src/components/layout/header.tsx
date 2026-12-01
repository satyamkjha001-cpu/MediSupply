"use client";

import Link from "next/link";
import { Menu, Shield } from "lucide-react";

export interface HeaderProps {
  onMenuToggle?: () => void;
  title?: string;
}

export function Header({ onMenuToggle, title = "Procurement Workspace" }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle sidebar"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <span className="text-sm font-semibold text-slate-800">{title}</span>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Shield className="h-3.5 w-3.5 text-teal-600" />
          Admin
        </Link>
        <Link
          href="/"
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          Public Site
        </Link>
      </div>
    </header>
  );
}
