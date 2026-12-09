import type { ResourceId } from "./common";

export type DosageForm =
  | "tablet"
  | "capsule"
  | "injection"
  | "syrup"
  | "cream"
  | "ointment"
  | "drops"
  | "inhaler"
  | "patch"
  | "powder"
  | "solution"
  | "suspension"
  | "gel"
  | "suppository"
  | "lozenge"
  | "other";

export interface Product {
  id: ResourceId;
  name: string;
  generic_name: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosage_form: DosageForm | null;
  pack_size: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateProductPayload {
  name: string;
  generic_name?: string | null;
  manufacturer?: string | null;
  strength?: string | null;
  dosage_form?: DosageForm | null;
  pack_size?: string | null;
  description?: string | null;
}

export type UpdateProductPayload = Partial<CreateProductPayload>;
