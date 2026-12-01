import type { OrganizationRole } from "@/types/common";

export function hasRole(
  userRole: OrganizationRole | null | undefined,
  allowedRoles: OrganizationRole[]
): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

export function canAccessAdmin(role: OrganizationRole | null | undefined): boolean {
  return role === "admin";
}
