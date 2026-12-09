import type { OrganizationCapability, PlatformRole } from "@/types/common";

export function hasRole(
  userRole: OrganizationCapability | null | undefined,
  allowedRoles: OrganizationCapability[]
): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

export function canAccessAdmin(role: PlatformRole | null | undefined): boolean {
  return role === "admin";
}
