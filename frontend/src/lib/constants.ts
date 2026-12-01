export const APP_NAME = "MediSupply";
export const APP_TAGLINE = "B2B Pharmaceutical Procurement Platform";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export const DOSAGE_FORM_OPTIONS = [
  { label: "Tablet", value: "tablet" },
  { label: "Capsule", value: "capsule" },
  { label: "Injection", value: "injection" },
  { label: "Syrup", value: "syrup" },
  { label: "Cream", value: "cream" },
  { label: "Ointment", value: "ointment" },
  { label: "Drops", value: "drops" },
  { label: "Inhaler", value: "inhaler" },
  { label: "Patch", value: "patch" },
  { label: "Powder", value: "powder" },
  { label: "Solution", value: "solution" },
  { label: "Suspension", value: "suspension" },
  { label: "Gel", value: "gel" },
  { label: "Suppository", value: "suppository" },
  { label: "Lozenge", value: "lozenge" },
  { label: "Other", value: "other" },
] as const;

export const VERIFICATION_STATUS_OPTIONS = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Suspended", value: "suspended" },
] as const;
