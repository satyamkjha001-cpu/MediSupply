export interface Organization {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateOrganizationPayload {
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
}

export type UpdateOrganizationPayload = Partial<CreateOrganizationPayload>;
