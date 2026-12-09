import type { DosageForm } from "@/types/product";

export interface ProductFormValues {
  name: string;
  generic_name: string;
  manufacturer: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  description: string;
}

export type ProductValidationErrors = Partial<
  Record<keyof ProductFormValues, string>
>;

export const DOSAGE_FORM_OPTIONS: ReadonlyArray<{
  value: DosageForm;
  label: string;
}> = [
  { value: "tablet", label: "Tablet" },
  { value: "capsule", label: "Capsule" },
  { value: "injection", label: "Injection" },
  { value: "syrup", label: "Syrup" },
  { value: "cream", label: "Cream" },
  { value: "ointment", label: "Ointment" },
  { value: "drops", label: "Drops" },
  { value: "inhaler", label: "Inhaler" },
  { value: "patch", label: "Patch" },
  { value: "powder", label: "Powder" },
  { value: "solution", label: "Solution" },
  { value: "suspension", label: "Suspension" },
  { value: "gel", label: "Gel" },
  { value: "suppository", label: "Suppository" },
  { value: "lozenge", label: "Lozenge" },
  { value: "other", label: "Other" },
];

const OPTIONAL_TEXT_LIMITS = {
  generic_name: { label: "Generic name", min: 2, max: 255 },
  manufacturer: { label: "Manufacturer", min: 2, max: 255 },
  strength: { label: "Strength", min: 2, max: 100 },
  pack_size: { label: "Pack size", min: 2, max: 100 },
} as const;

const OPTIONAL_TEXT_FIELDS = [
  "generic_name",
  "manufacturer",
  "strength",
  "pack_size",
] as const;

export function validateProduct(
  values: ProductFormValues
): ProductValidationErrors {
  const errors: ProductValidationErrors = {};
  const name = values.name.trim();

  if (name.length < 2 || name.length > 255) {
    errors.name = "Product name is required and must be 2–255 characters.";
  }

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const rules = OPTIONAL_TEXT_LIMITS[field];
    const value = values[field].trim();

    if (value && (value.length < rules.min || value.length > rules.max)) {
      errors[field] = `${rules.label} must be ${rules.min}–${rules.max} characters.`;
    }
  }

  if (
    values.dosage_form &&
    !DOSAGE_FORM_OPTIONS.some(({ value }) => value === values.dosage_form)
  ) {
    errors.dosage_form = "Choose a supported dosage form.";
  }

  return errors;
}
