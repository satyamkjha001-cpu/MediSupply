"use client";

import { Filter, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DOSAGE_FORM_OPTIONS } from "@/features/products/validators/product.validator";
import type { ProductFilters } from "@/features/products/services/product.service";

export interface ProductFiltersProps {
  value: ProductFilters;
  onApply: (filters: ProductFilters) => void;
}

export function ProductFilters({ value, onApply }: ProductFiltersProps) {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const dosageFormValue = String(formData.get("dosage_form") ?? "");
    onApply({
      manufacturer: String(formData.get("manufacturer") ?? "").trim(),
      dosage_form: DOSAGE_FORM_OPTIONS.find(
        ({ value: option }) => option === dosageFormValue
      )?.value,
      strength: String(formData.get("strength") ?? "").trim(),
    });
  }

  function handleReset() {
    onApply({});
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
    >
      <div>
        <label
          htmlFor="product-manufacturer"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Manufacturer
        </label>
        <Input
          id="product-manufacturer"
          name="manufacturer"
          defaultValue={value.manufacturer ?? ""}
          placeholder="Filter by manufacturer"
        />
      </div>
      <div>
        <label
          htmlFor="product-dosage-form"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Dosage form
        </label>
        <Select
          id="product-dosage-form"
          name="dosage_form"
          defaultValue={value.dosage_form ?? ""}
        >
          <option value="">All dosage forms</option>
          {DOSAGE_FORM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label
          htmlFor="product-strength"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Strength
        </label>
        <Input
          id="product-strength"
          name="strength"
          defaultValue={value.strength ?? ""}
          placeholder="e.g. 500 mg"
        />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" variant="outline" className="flex-1 lg:flex-none">
          <Filter aria-hidden="true" className="h-4 w-4" />
          Apply
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={handleReset}
          aria-label="Clear product filters"
          title="Clear filters"
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
