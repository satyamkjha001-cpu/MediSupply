"use client";

import Link from "next/link";
import { LogOut, Menu, Settings, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";

export interface HeaderProps {
  onMenuToggle?: () => void;
  mobileOpen?: boolean;
  title?: string;
}

export function Header({
  onMenuToggle,
  mobileOpen = false,
  title = "Procurement Workspace",
}: HeaderProps) {
  const router = useRouter();
  const { logout, isLoggingOut, logoutError, user } = useAuth();

  const handleLogout = async () => {
    const loggedOut = await logout();
    if (loggedOut) {
      router.replace("/login");
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-controls="primary-navigation"
            aria-expanded={mobileOpen}
            className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 lg:hidden"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        )}
        <p className="text-sm font-semibold text-slate-800">{title}</p>
      </div>

      <div className="flex items-center gap-3">
        {user && (
          <span className="hidden text-xs text-slate-500 md:inline">
            {user.first_name} {user.last_name}
          </span>
        )}
        {logoutError && (
          <span className="hidden max-w-48 text-xs text-red-600 lg:inline">
            {logoutError.message}
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={isLoggingOut}
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          aria-label={logoutError ? "Retry logout" : "Log out"}
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          <span className="hidden sm:inline">
            {logoutError ? "Retry logout" : "Logout"}
          </span>
        </Button>
        <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 sm:inline-flex">
          Workspace preview
        </span>
        <Link
          href="/dashboard/settings"
          className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Settings aria-hidden="true" className="h-4 w-4" />
          <span className="hidden sm:inline">Settings</span>
        </Link>
      </div>
    </header>
  );
}
