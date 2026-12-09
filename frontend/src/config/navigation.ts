import type { PlatformRole } from "@/types/common";

export interface NavItem {
  label: string;
  href: string;
  section?: string;
  requiredRoles?: readonly PlatformRole[];
}

export const publicNavItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Contact", href: "/contact" },
];

export const dashboardNavItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", section: "Workspace" },
  {
    label: "Organizations",
    href: "/dashboard/organizations",
    section: "Workspace",
  },
  { label: "Products", href: "/dashboard/products", section: "Workspace" },
  { label: "Buyers", href: "/dashboard/buyers", section: "Workspace" },
  { label: "Suppliers", href: "/dashboard/suppliers", section: "Workspace" },
  { label: "RFQs", href: "/dashboard/rfqs", section: "Workspace" },
  { label: "RFQ Discovery", href: "/dashboard/rfqs/discover", section: "Workspace", requiredRoles: ["supplier"] },
  { label: "Notifications", href: "/dashboard/notifications", section: "Account" },
  { label: "Quotations", href: "/dashboard/quotations", section: "Workspace" },
  { label: "Documents", href: "/dashboard/documents", section: "Workspace" },
  { label: "NDA", href: "/dashboard/nda", section: "Workspace" },
  {
    label: "Administration",
    href: "/admin",
    section: "Platform",
    requiredRoles: ["admin"],
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    section: "Account",
  },
];

export const adminNavItems: NavItem[] = [
  { label: "Admin Overview", href: "/admin", section: "Administration" },
  {
    label: "Organizations",
    href: "/admin/organizations",
    section: "Administration",
  },
  {
    label: "Verifications",
    href: "/admin/verifications",
    section: "Administration",
  },
  { label: "Users", href: "/admin/users", section: "Administration" },
  {
    label: "Audit Logs",
    href: "/admin/audit-logs",
    section: "Administration",
  },
  {
    label: "Integrations",
    href: "/admin/integrations",
    section: "Administration",
  },
];
