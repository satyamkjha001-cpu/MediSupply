export type NdaStatus = "pending" | "signed" | "expired" | "revoked";
export type NdaScopeType = "organization" | "rfq";

export interface NdaAgreement {
  id: number;
  scope_type: NdaScopeType;
  rfq_id: number | null;
  buyer_organization_id: number;
  supplier_organization_id: number;
  status: NdaStatus;
  document_id: number | null;
  buyer_signed_at: string | null;
  supplier_signed_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface DocumentRecord {
  id: number;
  owner_organization_id: number | null;
  uploaded_by: number;
  original_filename: string;
  storage_key: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}
