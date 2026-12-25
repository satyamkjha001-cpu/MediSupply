"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { editRfq, getRfqById } from "@/features/rfqs/services/rfq.service";
import type {
  CreateRfqPayload,
  Rfq,
  RfqVisibility,
} from "@/types/rfq";

interface ItemForm {
  /** Set when the item refers to a catalog product instead of a typed name. */
  product_id?: string;
  product_name: string;
  required_quantity: string;
  unit: string;
  specifications: string;
}

export default function EditRfqPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [rfq, setRfq] = useState<Rfq | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<RfqVisibility>("public");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [deadline, setDeadline] = useState("");
  const [items, setItems] = useState<ItemForm[]>([]);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(rawId)) {
      void Promise.resolve().then(() => {
        setError("The RFQ ID is invalid.");
        setIsLoading(false);
      });
      return;
    }
    void Promise.resolve().then(async () => {
      try {
        const result = await getRfqById(rawId);
        if (result.status !== "draft") {
          setError("Only draft RFQs can be edited.");
        } else {
          setRfq(result);
          setTitle(result.title);
          setDescription(result.description ?? "");
          setVisibility(result.visibility);
          setDeliveryLocation(result.delivery_location ?? "");
          setCurrency(result.currency);
          setDeadline(
            result.submission_deadline
              ? (() => {
                  const date = new Date(result.submission_deadline);
                  const offset = date.getTimezoneOffset();
                  const localDate = new Date(date.getTime() - offset * 60_000);
                  return localDate.toISOString().slice(0, 16);
                })()
              : ""
          );
          setItems(
            (result.items ?? []).map((item) => ({
              product_id: item.product_id ?? undefined,
              product_name:
                item.product_name ??
                (item.product_id ? `Catalog product ${item.product_id}` : ""),
              required_quantity: String(item.required_quantity),
              unit: item.unit ?? "",
              specifications: item.specifications
                ? JSON.stringify(item.specifications)
                : "",
            }))
          );
        }
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load the RFQ."
        );
      } finally {
        setIsLoading(false);
      }
    });
  }, [rawId]);

  function updateItem(index: number, field: keyof ItemForm, value: string) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 5 || title.trim().length > 200) {
      setError("Title must contain between 5 and 200 characters.");
      return;
    }
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      setError("Currency must be a valid three-letter currency code.");
      return;
    }
    if (
      !deadline ||
      Number.isNaN(new Date(deadline).getTime()) ||
      new Date(deadline).getTime() <= Date.now()
    ) {
      setError("Submission deadline must be a valid future date.");
      return;
    }
    if (items.length < 1 || items.length > 100) {
      setError("RFQ must contain between 1 and 100 items.");
      return;
    }

    const normalizedItems: CreateRfqPayload["items"] = [];
    for (const item of items) {
      if (!item.product_name.trim()) {
        setError("Every item requires a product name.");
        return;
      }
      const quantity = Number(item.required_quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        setError("Every required quantity must be positive.");
        return;
      }
      let specifications: Record<string, unknown> | undefined;
      if (item.specifications.trim()) {
        try {
          const parsed = JSON.parse(item.specifications);
          if (
            parsed === null ||
            Array.isArray(parsed) ||
            typeof parsed !== "object"
          ) {
            throw new Error("invalid");
          }
          specifications = parsed as Record<string, unknown>;
        } catch {
          setError("Specifications must be a valid JSON object.");
          return;
        }
      }
      normalizedItems.push({
        ...(item.product_id
          ? { product_id: item.product_id }
          : { product_name: item.product_name.trim() }),
        required_quantity: quantity,
        ...(item.unit.trim() ? { unit: item.unit.trim() } : {}),
        ...(specifications ? { specifications } : {}),
      });
    }

    setIsSubmitting(true);
    try {
      await editRfq(rawId, {
        title: title.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        visibility,
        ...(deliveryLocation.trim()
          ? { delivery_location: deliveryLocation.trim() }
          : {}),
        currency: currency.trim().toUpperCase(),
        submission_deadline: new Date(deadline).toISOString(),
        items: normalizedItems,
      });
      router.push(`/dashboard/rfqs/${rawId}?edited=1`);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The RFQ could not be updated."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingState label="Loading RFQ editor..." />;

  if (error && !rfq) {
    return (
      <Card className="p-5">
        <FormError message={error} />
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => router.push("/dashboard/rfqs")}
        >
          Back to RFQs
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Edit RFQ"
        description="Only draft RFQs can be edited."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/dashboard/rfqs/${rawId}`)}
          >
            Cancel
          </Button>
        }
      />
      {error && <FormError message={error} />}
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <Card className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
          <FormField label="RFQ title" htmlFor="edit-rfq-title" required>
            <Input id="edit-rfq-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} />
          </FormField>
          <FormField label="Visibility" htmlFor="edit-rfq-visibility" required>
            <Select id="edit-rfq-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as RfqVisibility)}>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Description" htmlFor="edit-rfq-description">
              <Textarea id="edit-rfq-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={4} />
            </FormField>
          </div>
          <FormField label="Delivery location" htmlFor="edit-rfq-location">
            <Input id="edit-rfq-location" value={deliveryLocation} onChange={(event) => setDeliveryLocation(event.target.value)} />
          </FormField>
          <FormField label="Currency" htmlFor="edit-rfq-currency" required>
            <Input id="edit-rfq-currency" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Submission deadline" htmlFor="edit-rfq-deadline" required>
              <Input id="edit-rfq-deadline" type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
            </FormField>
          </div>
        </Card>

        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">RFQ items</h2>
            <Button type="button" variant="outline" onClick={() => setItems((current) => [...current, { product_name: "", required_quantity: "", unit: "", specifications: "" }])}>
              <Plus aria-hidden="true" className="h-4 w-4" />Add item
            </Button>
          </div>
          {items.map((item, index) => (
            <div key={index} className="rounded-lg border border-slate-200 p-4">
              <div className="mb-4 flex justify-between">
                <p className="text-sm font-semibold">Item {index + 1}</p>
                {items.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                    <Trash2 aria-hidden="true" className="h-4 w-4" />Remove
                  </Button>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Product name" required>
                  <Input value={item.product_name} disabled={Boolean(item.product_id)} onChange={(event) => updateItem(index, "product_name", event.target.value)} />
                </FormField>
                <FormField label="Required quantity" required>
                  <Input type="number" min="0" step="any" value={item.required_quantity} onChange={(event) => updateItem(index, "required_quantity", event.target.value)} />
                </FormField>
                <FormField label="Unit">
                  <Input value={item.unit} onChange={(event) => updateItem(index, "unit", event.target.value)} />
                </FormField>
                <FormField label="Specifications" hint="Optional JSON object">
                  <Textarea value={item.specifications} onChange={(event) => updateItem(index, "specifications", event.target.value)} rows={3} />
                </FormField>
              </div>
            </div>
          ))}
        </Card>
        <div className="flex justify-end">
          <Button type="submit" isLoading={isSubmitting}>Save changes</Button>
        </div>
      </form>
    </div>
  );
}
