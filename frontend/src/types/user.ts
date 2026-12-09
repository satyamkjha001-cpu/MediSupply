import type { ResourceId } from "./common";

export interface User {
  id: ResourceId;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  email_verified_at: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateUserProfilePayload {
  first_name?: string;
  last_name?: string;
  phone?: string | null;
}
