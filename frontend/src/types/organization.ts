import type { ResourceId } from "./common";

export interface Organization {
  id: ResourceId;
  name: string | null;
  email: string | null;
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

export type OrganizationVerificationRole = "buyer" | "supplier";
export type OrganizationVerificationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";

export interface OrganizationVerificationSummary {
  id: ResourceId;
  role_type: OrganizationVerificationRole;
  status: OrganizationVerificationStatus;
  submitted_at: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  document_count: number;
}

export interface OrganizationMembership extends Organization {
  membership_role: "owner" | "admin" | "member";
  verifications: OrganizationVerificationSummary[];
}

export interface VerificationDocument {
  id: ResourceId;
  original_filename: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
  uploaded_by: ResourceId;
}

export interface PendingVerification {
  verification_id: ResourceId;
  organization_id: ResourceId;
  role_type: OrganizationVerificationRole;
  status: "pending";
  submitted_at: string | null;
  organization_name: string;
  organization_email: string;
  organization_phone: string | null;
  organization_address: string | null;
  document_count: number;
}

export interface VerificationDetails {
  verification_id: ResourceId;
  organization_id: ResourceId;
  role_type: OrganizationVerificationRole;
  status: OrganizationVerificationStatus;
  submitted_at: string | null;
  organization_name: string;
  organization_email: string;
  organization_phone: string | null;
  organization_address: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  documents: VerificationDocument[];
}
