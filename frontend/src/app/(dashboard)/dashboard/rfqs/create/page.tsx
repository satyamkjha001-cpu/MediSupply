"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { LoadingState } from "@/components/common/loading-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import { createOrganizationRfq } from "@/features/rfqs/services/rfq.service";
import type { OrganizationMembership } from "@/types/organization";
import type {
  CreateRfqPayload,
  RfqVisibility,
} from "@/types/rfq";

interface RfqItemForm {
  product_name: string;
  required_quantity: string;
  unit: string;
  specifications: string;
}

interface RfqFormValues {
  organizationId: string;
  title: string;
  description: string;
  visibility: RfqVisibility;
  deliveryLocation: string;
  currency: string;
  submissionDeadline: string;
  items: RfqItemForm[];
}

type RfqFormErrors = Partial<
  Record<
    | "organizationId"
    | "title"
    | "description"
    | "deliveryLocation"
    | "currency"
    | "submissionDeadline",
    string
  >
>;

const emptyItem = (): RfqItemForm => ({
  product_name: "",
  required_quantity: "",
  unit: "",
  specifications: "",
});

export default function CreateRfqPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [isLoadingOrganizations, setIsLoadingOrganizations] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [organizationError, setOrganizationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<RfqFormErrors>({});
  const [itemErrors, setItemErrors] = useState<
    Record<number, Partial<Record<keyof RfqItemForm, string>>>
  >({});
  const [values, setValues] = useState<RfqFormValues>({
    organizationId: "",
    title: "",
    description: "",
    visibility: "public",
    deliveryLocation: "",
    currency: "INR",
    submissionDeadline: "",
    items: [emptyItem()],
  });

  const loadOrganizations = useCallback(async () => {
    setIsLoadingOrganizations(true);
    setOrganizationError(null);
    try {
      const result = await getMyOrganizations();
      setOrganizations(result);
      setValues((current) => ({
        ...current,
        organizationId: current.organizationId || result[0]?.id || "",
      }));
    } catch (error) {
      setOrganizationError(
        error instanceof Error
          ? error.message
          : "Unable to load your organizations."
      );
    } finally {
      setIsLoadingOrganizations(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrganizations());
  }, [loadOrganizations]);

  function updateField<K extends keyof RfqFormValues>(
    field: K,
    value: RfqFormValues[K]
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError(null);
  }

  function updateItem(
    index: number,
    field: keyof RfqItemForm,
    value: string
  ) {
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
    setItemErrors((current) => ({
      ...current,
      [index]: {
        ...current[index],
        [field]: undefined,
      },
    }));
    setSubmitError(null);
  }

  function addItem() {
    setValues((current) => ({
      ...current,
      items: [...current.items, emptyItem()],
    }));
  }

  function removeItem(index: number) {
    setValues((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
    setItemErrors((current) => {
      const next: Record<
        number,
        Partial<Record<keyof RfqItemForm, string>>
      > = {};
      Object.entries(current).forEach(([key, value]) => {
        const itemIndex = Number(key);
        if (itemIndex < index) next[itemIndex] = value;
        if (itemIndex > index) next[itemIndex - 1] = value;
      });
      return next;
    });
  }

  function validate(): boolean {
    const nextErrors: RfqFormErrors = {};

    if (!values.organizationId) {
      nextErrors.organizationId = "Select a buyer organization.";
    }
    if (values.title.trim().length < 5 || values.title.trim().length > 200) {
      nextErrors.title = "Title must contain between 5 and 200 characters.";
    }
    if (
      values.description &&
      (values.description.trim().length < 1 ||
        values.description.trim().length > 5000)
    ) {
      nextErrors.description =
        "Description must contain no more than 5000 characters.";
    }
    if (
      values.deliveryLocation &&
      values.deliveryLocation.trim().length > 500
    ) {
      nextErrors.deliveryLocation =
        "Delivery location must not exceed 500 characters.";
    }
    if (!/^[A-Za-z]{3}$/.test(values.currency.trim())) {
      nextErrors.currency =
        "Currency must be a valid three-letter currency code.";
    }
    if (
      !values.submissionDeadline ||
      Number.isNaN(new Date(values.submissionDeadline).getTime()) ||
      new Date(values.submissionDeadline).getTime() <= Date.now()
    ) {
      nextErrors.submissionDeadline =
        "Submission deadline must be a valid future date.";
    }

    const nextItemErrors: Record<
      number,
      Partial<Record<keyof RfqItemForm, string>>
    > = {};

    if (values.items.length < 1 || values.items.length > 100) {
      setSubmitError("RFQ must contain between 1 and 100 items.");
    }

    values.items.forEach((item, index) => {
      const itemError: Partial<Record<keyof RfqItemForm, string>> = {};
      if (
        item.product_name.trim().length < 1 ||
        item.product_name.trim().length > 200
      ) {
        itemError.product_name =
          "Product name must contain between 1 and 200 characters.";
      }
      const quantity = Number(item.required_quantity);
      if (
        item.required_quantity.trim() === "" ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        itemError.required_quantity =
          "Required quantity must be a positive number.";
      }
      if (item.unit && item.unit.trim().length > 50) {
        itemError.unit = "Unit must not exceed 50 characters.";
      }
      if (item.specifications.trim()) {
        try {
          const parsed = JSON.parse(item.specifications);
          if (
            parsed === null ||
            Array.isArray(parsed) ||
            typeof parsed !== "object"
          ) {
            itemError.specifications =
              "Specifications must be a valid JSON object.";
          }
        } catch {
          itemError.specifications =
            "Specifications must be a valid JSON object.";
        }
      }
      if (Object.keys(itemError).length > 0) {
        nextItemErrors[index] = itemError;
      }
    });

    setErrors(nextErrors);
    setItemErrors(nextItemErrors);
    return (
      Object.keys(nextErrors).length === 0 &&
      Object.keys(nextItemErrors).length === 0 &&
      values.items.length >= 1 &&
      values.items.length <= 100
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const items = values.items.map((item) => {
      const specifications = item.specifications.trim()
        ? (JSON.parse(item.specifications) as Record<string, unknown>)
        : undefined;
      return {
        product_name: item.product_name.trim(),
        required_quantity: Number(item.required_quantity),
        ...(item.unit.trim() ? { unit: item.unit.trim() } : {}),
        ...(specifications ? { specifications } : {}),
      };
    });

    const payload: CreateRfqPayload = {
      title: values.title.trim(),
      ...(values.description.trim()
        ? { description: values.description.trim() }
        : {}),
      visibility: values.visibility,
      ...(values.deliveryLocation.trim()
        ? { delivery_location: values.deliveryLocation.trim() }
        : {}),
      currency: values.currency.trim().toUpperCase(),
      submission_deadline: new Date(values.submissionDeadline).toISOString(),
      items,
    };

    setIsSubmitting(true);
    try {
      const created = await createOrganizationRfq(
        values.organizationId,
        payload
      );
      if (created?.id) {
        router.push(`/dashboard/rfqs/${created.id}`);
      } else {
        router.push("/dashboard/rfqs?created=1");
      }
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "The RFQ could not be created. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoadingOrganizations) {
    return <LoadingState label="Loading buyer organizations..." />;
  }

  if (organizationError) {
    return (
      <Card className="p-5">
        <FormError message={organizationError} />
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => void loadOrganizations()}
        >
          Retry
        </Button>
      </Card>
    );
  }

  if (organizations.length === 0) {
    return (
      <EmptyState
        title="No buyer organization found"
        description="Join or create an organization before creating RFQs."
        action={
          <Button
            type="button"
            onClick={() => router.push("/dashboard/organizations")}
          >
            View organizations
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Create RFQ"
        description="Provide procurement requirements and add one or more items."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/dashboard/rfqs")}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        }
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {submitError && <FormError message={submitError} />}

        <Card className="space-y-5 p-4 sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              RFQ details
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Fields marked with an asterisk are required.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Buyer organization"
              htmlFor="rfq-organization"
              required
              error={errors.organizationId}
            >
              <Select
                id="rfq-organization"
                value={values.organizationId}
                onChange={(event) =>
                  updateField("organizationId", event.target.value)
                }
                hasError={Boolean(errors.organizationId)}
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name || "Unnamed organization"}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Visibility"
              htmlFor="rfq-visibility"
              required
            >
              <Select
                id="rfq-visibility"
                value={values.visibility}
                onChange={(event) =>
                  updateField(
                    "visibility",
                    event.target.value as RfqVisibility
                  )
                }
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </Select>
            </FormField>

            <div className="sm:col-span-2">
              <FormField
                label="RFQ title"
                htmlFor="rfq-title"
                required
                error={errors.title}
              >
                <Input
                  id="rfq-title"
                  value={values.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  maxLength={200}
                  placeholder="Enter a clear procurement title"
                  hasError={Boolean(errors.title)}
                />
              </FormField>
            </div>

            <div className="sm:col-span-2">
              <FormField
                label="Description"
                htmlFor="rfq-description"
                error={errors.description}
              >
                <Textarea
                  id="rfq-description"
                  value={values.description}
                  onChange={(event) =>
                    updateField("description", event.target.value)
                  }
                  rows={4}
                  maxLength={5000}
                  placeholder="Describe the procurement requirements"
                  hasError={Boolean(errors.description)}
                />
              </FormField>
            </div>

            <FormField
              label="Delivery location"
              htmlFor="rfq-delivery-location"
              error={errors.deliveryLocation}
            >
              <Input
                id="rfq-delivery-location"
                value={values.deliveryLocation}
                onChange={(event) =>
                  updateField("deliveryLocation", event.target.value)
                }
                maxLength={500}
                placeholder="City, state, or delivery address"
                hasError={Boolean(errors.deliveryLocation)}
              />
            </FormField>

            <FormField
              label="Currency"
              htmlFor="rfq-currency"
              required
              error={errors.currency}
            >
              <Input
                id="rfq-currency"
                value={values.currency}
                onChange={(event) =>
                  updateField("currency", event.target.value.toUpperCase())
                }
                maxLength={3}
                placeholder="INR"
                hasError={Boolean(errors.currency)}
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField
                label="Submission deadline"
                htmlFor="rfq-deadline"
                required
                error={errors.submissionDeadline}
              >
                <Input
                  id="rfq-deadline"
                  type="datetime-local"
                  value={values.submissionDeadline}
                  onChange={(event) =>
                    updateField("submissionDeadline", event.target.value)
                  }
                  hasError={Boolean(errors.submissionDeadline)}
                />
              </FormField>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                RFQ items
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Add each product or requirement separately.
              </p>
            </div>
            <Button type="button" variant="outline" onClick={addItem}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              Add item
            </Button>
          </div>

          {values.items.map((item, index) => (
            <div
              key={index}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Item {index + 1}
                </h3>
                {values.items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(index)}
                    aria-label={`Remove item ${index + 1}`}
                    disabled={isSubmitting}
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                    Remove
                  </Button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Product name"
                  htmlFor={`rfq-item-name-${index}`}
                  required
                  error={itemErrors[index]?.product_name}
                >
                  <Input
                    id={`rfq-item-name-${index}`}
                    value={item.product_name}
                    onChange={(event) =>
                      updateItem(index, "product_name", event.target.value)
                    }
                    maxLength={200}
                    placeholder="Product or material name"
                    hasError={Boolean(itemErrors[index]?.product_name)}
                  />
                </FormField>

                <FormField
                  label="Required quantity"
                  htmlFor={`rfq-item-quantity-${index}`}
                  required
                  error={itemErrors[index]?.required_quantity}
                >
                  <Input
                    id={`rfq-item-quantity-${index}`}
                    type="number"
                    min="0"
                    step="any"
                    value={item.required_quantity}
                    onChange={(event) =>
                      updateItem(
                        index,
                        "required_quantity",
                        event.target.value
                      )
                    }
                    placeholder="0"
                    hasError={Boolean(
                      itemErrors[index]?.required_quantity
                    )}
                  />
                </FormField>

                <FormField
                  label="Unit"
                  htmlFor={`rfq-item-unit-${index}`}
                  error={itemErrors[index]?.unit}
                >
                  <Input
                    id={`rfq-item-unit-${index}`}
                    value={item.unit}
                    onChange={(event) =>
                      updateItem(index, "unit", event.target.value)
                    }
                    maxLength={50}
                    placeholder="boxes, units, kg"
                    hasError={Boolean(itemErrors[index]?.unit)}
                  />
                </FormField>

                <FormField
                  label="Specifications"
                  htmlFor={`rfq-item-specifications-${index}`}
                  hint='Optional JSON object, for example {"strength":"500 mg"}'
                  error={itemErrors[index]?.specifications}
                >
                  <Textarea
                    id={`rfq-item-specifications-${index}`}
                    value={item.specifications}
                    onChange={(event) =>
                      updateItem(
                        index,
                        "specifications",
                        event.target.value
                      )
                    }
                    rows={3}
                    placeholder='{"strength":"500 mg"}'
                    hasError={Boolean(itemErrors[index]?.specifications)}
                  />
                </FormField>
              </div>
            </div>
          ))}
        </Card>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/dashboard/rfqs")}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Create RFQ
          </Button>
        </div>
      </form>
    </div>
  );
}
