import type { ResourceId } from "./common";

export interface Buyer {
  id: ResourceId;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateBuyerPayload {
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
}

export type UpdateBuyerPayload = Partial<CreateBuyerPayload>;
