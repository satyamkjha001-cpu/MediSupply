export interface NavItem {
  label: string;
  href: string;
}

export const publicNavItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Contact", href: "/contact" },
];

export const dashboardNavItems: NavItem[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Organizations", href: "/organizations" },
  { label: "Products", href: "/products" },
  { label: "Buyers", href: "/buyers" },
  { label: "Suppliers", href: "/suppliers" },
  { label: "RFQs", href: "/rfqs" },
  { label: "Quotations", href: "/quotations" },
  { label: "NDAs", href: "/nda" },
  { label: "Documents", href: "/documents" },
  { label: "Notifications", href: "/notifications" },
  { label: "Settings", href: "/settings/profile" },
];

export const adminNavItems: NavItem[] = [
  { label: "Admin Overview", href: "/admin" },
  { label: "Organizations", href: "/admin/organizations" },
  { label: "Verifications", href: "/admin/verifications" },
  { label: "Users", href: "/admin/users" },
  { label: "Audit Logs", href: "/admin/audit-logs" },
  { label: "Integrations", href: "/admin/integrations" },
];
