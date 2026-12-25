"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoadingState } from "@/components/common/loading-state";
import { FormError } from "@/components/forms/form-error";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { adminNavItems, dashboardNavItems, navItemsForRole } from "@/config/navigation";
import { useAuth } from "@/contexts/auth-context";
import { canAccessAdmin } from "@/lib/auth/permissions";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user, refreshSession } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  if (status === "error") {
    return (
      <div className="mx-auto flex min-h-screen max-w-md items-center px-6">
        <div className="w-full space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-lg font-semibold text-slate-950">
            Unable to verify your session
          </h1>
          <FormError message="The server could not be reached. Please try again." />
          <Button type="button" onClick={() => void refreshSession()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <LoadingState
        className="min-h-screen"
        label={
          status === "loading"
            ? "Restoring your MediSupply session..."
            : "Redirecting to login..."
        }
      />
    );
  }

  // The API enforces this too; here it avoids showing pages that cannot load.
  if (!canAccessAdmin(user?.platform_role)) {
    return (
      <DashboardShell
        navItems={navItemsForRole(dashboardNavItems, user?.platform_role)}
        title="Platform Administration"
      >
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
        >
          Administrator access is required to open this section.
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      navItems={[
        ...adminNavItems,
        { label: "Dashboard", href: "/dashboard", section: "Workspace" },
      ]}
      title="Platform Administration"
    >
      {children}
    </DashboardShell>
  );
}
