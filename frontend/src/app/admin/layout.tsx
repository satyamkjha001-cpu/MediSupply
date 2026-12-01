import { adminNavItems } from "@/config/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell navItems={adminNavItems} title="Platform Administration">
      {children}
    </DashboardShell>
  );
}
