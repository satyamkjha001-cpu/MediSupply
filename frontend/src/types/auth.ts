import type { OrganizationRole } from "./common";
import type { User } from "./user";

export interface AuthSession {
  user: User;
  role: OrganizationRole;
  organizationId: number | null;
  accessToken: string;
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
  organization_name?: string;
  role?: "buyer" | "supplier";
}
