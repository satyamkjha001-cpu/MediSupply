export type RfqVisibility = "public" | "private";
export type RfqStatus = "draft" | "published" | "closed" | "awarded" | "cancelled";

export interface RfqItem {
  id: number;
  rfq_id: number;
  product_id: number | null;
  product_name: string;
  required_quantity: number;
  unit: string | null;
  specifications?: Record<string, unknown> | null;
}

export interface Rfq {
  id: number;
  buyer_organization_id: number;
  created_by: number;
  title: string;
  description: string | null;
  visibility: RfqVisibility;
  status: RfqStatus;
  delivery_location: string | null;
  currency: string;
  submission_deadline: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  items?: RfqItem[];
}
