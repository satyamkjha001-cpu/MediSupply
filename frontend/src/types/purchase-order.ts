import type { ResourceId } from "./common";
import type { RfqPagination } from "./rfq";

/** Amounts are strings, so large values keep their exact digits. */
export interface PurchaseOrderTotal {
  currency: string;
  subtotal: string;
  tax: string;
  total: string;
}

export interface PurchaseOrder {
  id: ResourceId;
  order_number: string;
  rfq_id: ResourceId;
  rfq_title: string;
  quotation_id: ResourceId;
  quotation_version_number: number;
  buyer_organization_id: ResourceId;
  buyer_organization_name: string;
  supplier_organization_id: ResourceId;
  supplier_organization_name: string;
  delivery_location: string | null;
  notes: string | null;
  created_at: string;
  /** One entry per currency used in the order. */
  totals: PurchaseOrderTotal[];
}

export interface PurchaseOrderItem {
  id: ResourceId;
  product_name: string;
  unit: string | null;
  specifications: Record<string, unknown> | null;
  quantity: string;
  unit_price: string;
  currency: string;
  tax_percent: string;
  lead_time_days: number | null;
  /** Quantity times unit price, before tax. */
  line_subtotal: string;
}

export interface PurchaseOrderDetail extends PurchaseOrder {
  items: PurchaseOrderItem[];
}

export interface PurchaseOrderList {
  orders: PurchaseOrder[];
  pagination: RfqPagination;
}
