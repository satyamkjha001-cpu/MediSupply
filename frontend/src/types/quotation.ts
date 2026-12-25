import type { ResourceId } from "./common";

export type QuotationStatus = "draft" | "submitted" | "withdrawn";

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
  created_by: ResourceId;
  created_at: string;
}

export interface QuotationVersion {
  id: ResourceId;
  quotation_id: ResourceId;
  version_number: number;
  status: QuotationStatus;
  notes: string | null;
  valid_until: string | null;
  submitted_at: string | null;
  created_by: ResourceId;
  created_at: string;
  /** The buyer's decision on this version, once there is one. */
  decision?: "accepted" | "rejected" | null;
  items?: QuotationItem[];
}

export interface QuotationDetail extends Quotation {
  rfq_status: "draft" | "published" | "closed" | "awarded" | "cancelled";
  rfq_visibility: "public" | "private";
  buyer_organization_id: ResourceId;
  rfq_title: string;
  supplier_organization_name: string;
  versions: QuotationVersion[];
  latest_version?: QuotationVersion;
}

export interface QuotationCreated extends Quotation {
  latest_version: QuotationVersion;
}

export interface CreateQuotationItemPayload {
  rfq_item_id: ResourceId;
  offered_quantity: number;
  unit_price: number;
  currency: string;
  tax_percent?: number;
  lead_time_days?: number | null;
}

export interface CreateQuotationPayload {
  supplier_organization_id: ResourceId;
  notes?: string;
  valid_until?: string;
  items: CreateQuotationItemPayload[];
}

export interface RevisionPayload {
  /** Null clears the value; leaving it out keeps the previous one. */
  notes?: string | null;
  valid_until?: string | null;
  items?: CreateQuotationItemPayload[];
}

export interface RfqQuotationSummary {
  id: ResourceId;
  rfq_id: ResourceId;
  supplier_organization_id: ResourceId;
  supplier_organization_name: string;
  created_by: ResourceId;
  created_at: string;
  latest_version: QuotationVersion | null;
}

export interface QuotationComparison {
  quotation_id: ResourceId;
  supplier_organization_id: ResourceId;
  supplier_organization_name: string;
  version_id: ResourceId;
  version_number: number;
  version_status: "submitted";
  notes: string | null;
  valid_until: string | null;
  submitted_at: string | null;
  estimated_total: number | string;
  offered_item_count: number;
}

/** The part of the accept response the page uses. */
export interface QuotationAcceptance {
  purchase_order: { id: ResourceId; order_number: string };
}

export interface QuotationDecision {
  id: ResourceId;
  rfq_id: ResourceId;
  quotation_id: ResourceId;
  quotation_version_id: ResourceId;
  decided_by: ResourceId;
  decision: "accepted" | "rejected";
  reason: string | null;
  decided_at: string;
  supplier_organization_name?: string;
  supplier_organization_id?: ResourceId;
  version_number?: number;
}
