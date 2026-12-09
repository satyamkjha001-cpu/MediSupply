import type { ResourceId } from "./common";

export type QuotationStatus =
  | "draft"
  | "submitted"
  | "revised"
  | "withdrawn"
  | "accepted"
  | "rejected";

export interface QuotationItem {
  id: ResourceId;
  quotation_version_id: ResourceId;
  rfq_item_id: ResourceId;
  offered_quantity: number;
  unit_price: number;
  currency: string;
  tax_percent: number | null;
  lead_time_days: number | null;
}

export interface Quotation {
  id: ResourceId;
  rfq_id: ResourceId;
  supplier_organization_id: ResourceId;
  masked_supplier_label?: string;
  version_number: number;
  status: QuotationStatus;
  notes: string | null;
  valid_until: string | null;
  submitted_at: string | null;
  created_at: string;
  items?: QuotationItem[];
}
