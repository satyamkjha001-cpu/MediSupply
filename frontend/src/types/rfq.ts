import type { ResourceId } from "./common";

export type RfqVisibility = "public" | "private";
export type RfqStatus = "draft" | "published" | "closed" | "awarded" | "cancelled";

export interface RfqItem {
  id: ResourceId;
  rfq_id?: ResourceId;
  product_id: ResourceId | null;
  product_name: string | null;
  required_quantity: number;
  unit: string | null;
  specifications?: Record<string, unknown> | null;
}

export interface Rfq {
  id: ResourceId;
  buyer_organization_id: ResourceId;
  created_by: ResourceId;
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

export interface RfqPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface RfqListResponse {
  success: true;
  statusCode: number;
  message: string;
  data: Rfq[];
  pagination: RfqPagination;
}

/** Give exactly one of product_id (catalog product) or product_name. */
export interface CreateRfqItemPayload {
  product_id?: ResourceId;
  product_name?: string;
  required_quantity: number;
  unit?: string;
  specifications?: Record<string, unknown>;
}

export interface CreateRfqPayload {
  title: string;
  description?: string;
  visibility: RfqVisibility;
  delivery_location?: string;
  currency: string;
  submission_deadline: string;
  items: CreateRfqItemPayload[];
}

export interface RfqCreateResponse {
  success: true;
  statusCode: number;
  message: string;
  data: Rfq;
}

export interface RfqDetailResponse {
  success: true;
  statusCode: number;
  message: string;
  data: Rfq;
}

export interface RfqInvitation {
  id: ResourceId;
  rfq_id: ResourceId;
  supplier_organization_id: ResourceId;
  supplier_organization_name?: string;
  invited_by: ResourceId;
  status: "pending" | "accepted" | "declined" | "expired";
  invited_at: string;
  responded_at: string | null;
}

export interface RfqActivity {
  id: ResourceId;
  actor_user_id: ResourceId | null;
  organization_id: ResourceId | null;
  action: string;
  entity_type: "rfq";
  entity_id: ResourceId | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface Notification {
  id: ResourceId;
  type: string;
  message: string;
  payload: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}
