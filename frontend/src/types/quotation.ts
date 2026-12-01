export type QuotationStatus =
  | "draft"
  | "submitted"
  | "revised"
  | "withdrawn"
  | "accepted"
  | "rejected";

export interface QuotationItem {
  id: number;
  quotation_version_id: number;
  rfq_item_id: number;
  offered_quantity: number;
  unit_price: number;
  currency: string;
  tax_percent: number | null;
  lead_time_days: number | null;
}

export interface Quotation {
  id: number;
  rfq_id: number;
  supplier_organization_id: number;
  masked_supplier_label?: string;
  version_number: number;
  status: QuotationStatus;
  notes: string | null;
  valid_until: string | null;
  submitted_at: string | null;
  created_at: string;
  items?: QuotationItem[];
}
