export type SortOrder = "ASC" | "DESC";
export type ResourceId = string;

export type VerificationStatus = "pending" | "approved" | "rejected" | "suspended";

export type OrganizationCapability = "buyer" | "supplier";
export type PlatformRole = "buyer" | "supplier" | "admin";

export interface PaginationMeta {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

export interface SelectOption {
  label: string;
  value: string;
}
