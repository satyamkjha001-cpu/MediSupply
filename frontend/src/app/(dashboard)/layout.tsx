import { dashboardNavItems } from "@/config/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell navItems={dashboardNavItems} title="Procurement Workspace">
      {children}
    </DashboardShell>
  );
}
