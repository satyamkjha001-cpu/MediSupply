import type { ResourceId, VerificationStatus } from "./common";

export interface Supplier {
  id: ResourceId;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  verification_id: ResourceId;
  role_type: "supplier";
  verification_status: VerificationStatus;
  submitted_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSupplierPayload {
  organization_id?: ResourceId;
  name?: string;
  email?: string;
  phone?: string | null;
  address?: string | null;
}

export interface UpdateSupplierPayload {
  name?: string;
  email?: string;
  phone?: string | null;
  address?: string | null;
}

export interface SupplierProductListing {
  id: ResourceId;
  supplier_organization_id: ResourceId;
  product_id: ResourceId;
  product_name: string;
  generic_name: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosage_form: string | null;
  pack_size: string | null;
  supplier_sku: string | null;
  price: string | number | null;
  currency: string;
  minimum_order_quantity: string | number | null;
  available_quantity: string | number | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface AddSupplierProductPayload {
  product_id: ResourceId;
  supplier_sku?: string | null;
  price?: number | null;
  currency?: string;
  minimum_order_quantity?: number | null;
  available_quantity?: number | null;
  is_available?: boolean;
}

export type UpdateSupplierProductPayload = Partial<
  Omit<AddSupplierProductPayload, "product_id">
>;
