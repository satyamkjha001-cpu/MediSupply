"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DOSAGE_FORM_OPTIONS,
  validateProduct,
} from "@/features/products/validators/product.validator";
import type {
  ProductFormValues,
  ProductValidationErrors,
} from "@/features/products/validators/product.validator";
import type { CreateProductPayload, Product } from "@/types/product";

export interface ProductFormProps {
  product?: Product | null;
  isSubmitting: boolean;
  onSubmit: (payload: CreateProductPayload) => Promise<void>;
  onCancel: () => void;
}

function getInitialValues(product?: Product | null): ProductFormValues {
  return {
    name: product?.name ?? "",
    generic_name: product?.generic_name ?? "",
    manufacturer: product?.manufacturer ?? "",
    strength: product?.strength ?? "",
    dosage_form: product?.dosage_form ?? "",
    pack_size: product?.pack_size ?? "",
    description: product?.description ?? "",
  };
}

export function ProductForm({
  product,
  isSubmitting,
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>(() =>
    getInitialValues(product)
  );
  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  function updateField<K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K]
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateProduct(values);
    setErrors(validationErrors);
    setSubmitError(null);

    if (Object.keys(validationErrors).length > 0) return;

    const payload: CreateProductPayload = {
      name: values.name.trim(),
      generic_name: values.generic_name.trim() || null,
      manufacturer: values.manufacturer.trim() || null,
      strength: values.strength.trim() || null,
      dosage_form:
        DOSAGE_FORM_OPTIONS.find(({ value }) => value === values.dosage_form)
          ?.value ?? null,
      pack_size: values.pack_size.trim() || null,
      description: values.description.trim() || null,
    };

    try {
      await onSubmit(payload);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "The product could not be saved. Please try again."
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {submitError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="product-name"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Product name <span className="text-red-600">*</span>
          </label>
          <Input
            id="product-name"
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            maxLength={255}
            autoComplete="off"
            required
            hasError={Boolean(errors.name)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "product-name-error" : undefined}
          />
          {errors.name && (
            <p id="product-name-error" className="mt-1 text-xs text-red-700">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-generic-name"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Generic name
          </label>
          <Input
            id="product-generic-name"
            value={values.generic_name}
            onChange={(event) =>
              updateField("generic_name", event.target.value)
            }
            maxLength={255}
            hasError={Boolean(errors.generic_name)}
            aria-invalid={Boolean(errors.generic_name)}
            aria-describedby={
              errors.generic_name ? "product-generic-name-error" : undefined
            }
          />
          {errors.generic_name && (
            <p
              id="product-generic-name-error"
              className="mt-1 text-xs text-red-700"
            >
              {errors.generic_name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-manufacturer"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Manufacturer
          </label>
          <Input
            id="product-manufacturer"
            value={values.manufacturer}
            onChange={(event) =>
              updateField("manufacturer", event.target.value)
            }
            maxLength={255}
            hasError={Boolean(errors.manufacturer)}
            aria-invalid={Boolean(errors.manufacturer)}
            aria-describedby={
              errors.manufacturer ? "product-manufacturer-error" : undefined
            }
          />
          {errors.manufacturer && (
            <p
              id="product-manufacturer-error"
              className="mt-1 text-xs text-red-700"
            >
              {errors.manufacturer}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-strength"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Strength
          </label>
          <Input
            id="product-strength"
            value={values.strength}
            onChange={(event) => updateField("strength", event.target.value)}
            maxLength={100}
            placeholder="e.g. 500 mg"
            hasError={Boolean(errors.strength)}
            aria-invalid={Boolean(errors.strength)}
            aria-describedby={
              errors.strength ? "product-strength-error" : undefined
            }
          />
          {errors.strength && (
            <p id="product-strength-error" className="mt-1 text-xs text-red-700">
              {errors.strength}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-dosage-form"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Dosage form
          </label>
          <Select
            id="product-dosage-form"
            value={values.dosage_form}
            onChange={(event) => updateField("dosage_form", event.target.value)}
            hasError={Boolean(errors.dosage_form)}
            aria-invalid={Boolean(errors.dosage_form)}
            aria-describedby={
              errors.dosage_form ? "product-dosage-form-error" : undefined
            }
          >
            <option value="">Select a dosage form</option>
            {DOSAGE_FORM_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {errors.dosage_form && (
            <p
              id="product-dosage-form-error"
              className="mt-1 text-xs text-red-700"
            >
              {errors.dosage_form}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-pack-size"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Pack size
          </label>
          <Input
            id="product-pack-size"
            value={values.pack_size}
            onChange={(event) => updateField("pack_size", event.target.value)}
            maxLength={100}
            placeholder="e.g. 10 tablets / strip"
            hasError={Boolean(errors.pack_size)}
            aria-invalid={Boolean(errors.pack_size)}
            aria-describedby={
              errors.pack_size ? "product-pack-size-error" : undefined
            }
          />
          {errors.pack_size && (
            <p
              id="product-pack-size-error"
              className="mt-1 text-xs text-red-700"
            >
              {errors.pack_size}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="product-description"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Description
          </label>
          <Textarea
            id="product-description"
            value={values.description}
            onChange={(event) => updateField("description", event.target.value)}
            rows={3}
            placeholder="Additional product details"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {product ? "Save changes" : "Create product"}
        </Button>
      </div>
    </form>
  );
}
