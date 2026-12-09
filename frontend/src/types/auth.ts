import type { OrganizationCapability } from "./common";

export interface AuthenticatedUser {
  id: string | number;
  first_name: string;
  last_name: string;
  email: string;
  platform_role: "buyer" | "supplier" | "admin";
  is_active: boolean;
  email_verified_at: string | null;
}

export interface AuthSession {
  user: AuthenticatedUser;
  role: OrganizationCapability;
  organizationId: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  phone?: string;
}
