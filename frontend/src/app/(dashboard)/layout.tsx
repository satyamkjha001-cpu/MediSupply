"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { dashboardNavItems } from "@/config/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/contexts/auth-context";
import { LoadingState } from "@/components/common/loading-state";
import { FormError } from "@/components/forms/form-error";
import { Button } from "@/components/ui/button";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, refreshSession } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  if (status === "loading") {
    return (
      <LoadingState
        className="min-h-screen"
        label="Restoring your MediSupply session..."
      />
    );
  }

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
        label="Redirecting to login..."
      />
    );
  }

  return (
    <DashboardShell navItems={dashboardNavItems} title="Procurement Workspace">
      {children}
    </DashboardShell>
  );
}
