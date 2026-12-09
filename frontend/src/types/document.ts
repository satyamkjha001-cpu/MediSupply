import type { ResourceId } from "./common";

export type NdaStatus = "pending" | "signed" | "expired" | "revoked";
export type NdaScopeType = "organization" | "rfq";

export interface NdaAgreement {
  id: ResourceId;
  scope_type: NdaScopeType;
  rfq_id: ResourceId | null;
  buyer_organization_id: ResourceId;
  supplier_organization_id: ResourceId;
  status: NdaStatus;
  document_id: ResourceId | null;
  buyer_signed_at: string | null;
  supplier_signed_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface DocumentRecord {
  id: ResourceId;
  owner_organization_id: ResourceId | null;
  uploaded_by: ResourceId;
  original_filename: string;
  storage_key: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}
