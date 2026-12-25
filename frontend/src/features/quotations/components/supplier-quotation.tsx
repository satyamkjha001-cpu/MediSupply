"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert } from "@/components/common/alert";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { StatusBadge } from "@/components/common/status-badge";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  errorMessage,
  formatDateTime,
  formatDay,
  getCurrentVersion,
  isPast,
  toDateInput,
  toEndOfDay,
} from "@/features/quotations/quotation-utils";
import {
  createQuotation,
  createQuotationRevision,
  getSupplierQuotationForRfq,
  patchQuotationVersion,
  submitQuotationVersion,
  withdrawQuotationVersion,
} from "@/features/quotations/services/quotation.service";
import { getRfqById } from "@/features/rfqs/services/rfq.service";
import type {
  CreateQuotationItemPayload,
  QuotationDetail,
  QuotationVersion,
} from "@/types/quotation";
import type { Rfq } from "@/types/rfq";
import { QuotationItemsTable, QuotationTotals } from "./quotation-items-table";

/** Text, exactly as typed, so a field can be empty while it is being edited. */
interface ItemForm {
  rfqItemId: string;
  quantity: string;
  unitPrice: string;
  currency: string;
  tax: string;
  leadTime: string;
}

interface QuotationForm {
  items: ItemForm[];
  notes: string;
  validUntil: string;
}

function toForm(rfq: Rfq, version: QuotationVersion | undefined): QuotationForm {
  if (version?.items) {
    return {
      notes: version.notes ?? "",
      validUntil: toDateInput(version.valid_until),
      items: version.items.map((item) => ({
        rfqItemId: String(item.rfq_item_id),
        quantity: String(item.offered_quantity),
        unitPrice: String(item.unit_price),
        currency: item.currency,
        tax: String(item.tax_percent ?? 0),
        leadTime: item.lead_time_days === null ? "" : String(item.lead_time_days),
      })),
    };
  }
  return {
    notes: "",
    validUntil: "",
    items: (rfq.items ?? []).map((item) => ({
      rfqItemId: String(item.id),
      quantity: String(Number(item.required_quantity)),
      // Left empty on purpose: a price of zero must be a choice.
      unitPrice: "",
      currency: rfq.currency,
      tax: "0",
      leadTime: "",
    })),
  };
}

const toItem = (item: ItemForm): CreateQuotationItemPayload => ({
  rfq_item_id: item.rfqItemId,
  offered_quantity: Number(item.quantity),
  unit_price: Number(item.unitPrice),
  currency: item.currency.trim().toUpperCase(),
  tax_percent: Number(item.tax || 0),
  lead_time_days: item.leadTime.trim() === "" ? null : Number(item.leadTime),
});

type ItemErrors = Partial<Record<keyof ItemForm, string>>;

function validateItem(item: ItemForm): ItemErrors {
  const errors: ItemErrors = {};
  const value = toItem(item);
  if (!(value.offered_quantity > 0)) errors.quantity = "Enter a quantity above 0.";
  if (item.unitPrice.trim() === "" || !(value.unit_price >= 0)) errors.unitPrice = "Enter a price.";
  if (!/^[A-Z]{3}$/.test(value.currency)) errors.currency = "Use 3 letters, such as INR.";
  if (!(Number(item.tax || 0) >= 0 && Number(item.tax || 0) <= 100)) errors.tax = "Use 0 to 100.";
  if (
    value.lead_time_days != null &&
    !(Number.isInteger(value.lead_time_days) && value.lead_time_days >= 0)
  ) {
    errors.leadTime = "Use whole days.";
  }
  return errors;
}

export function SupplierQuotation({
  organizationId,
  rfqId,
}: {
  organizationId: string;
  rfqId: string;
}) {
  const [rfq, setRfq] = useState<Rfq | null>(null);
  const [quotation, setQuotation] = useState<QuotationDetail | null>(null);
  const [form, setForm] = useState<QuotationForm>({ items: [], notes: "", validUntil: "" });
  const [showErrors, setShowErrors] = useState(false);
  const [isPastDeadline, setIsPastDeadline] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [validUntilError, setValidUntilError] = useState<string | undefined>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [confirming, setConfirming] = useState<"submit" | "withdraw" | null>(null);

  const load = useCallback(async () => {
    try {
      const [loadedRfq, loadedQuotation] = await Promise.all([
        getRfqById(rfqId),
        getSupplierQuotationForRfq(rfqId, organizationId),
      ]);
      setRfq(loadedRfq);
      setQuotation(loadedQuotation);
      setForm(toForm(loadedRfq, loadedQuotation?.versions.at(-1)));
      setIsPastDeadline(isPast(loadedRfq.submission_deadline));
      setIsExpired(
        loadedQuotation
          ? isPast(getCurrentVersion(loadedQuotation)?.valid_until ?? null)
          : false
      );
      setValidUntilError(undefined);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, "Unable to load the RFQ."));
    }
  }, [organizationId, rfqId]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loadError) {
    return (
      <ErrorState
        title="RFQ unavailable"
        description={loadError}
        action={<Button variant="outline" onClick={() => void load()}>Retry</Button>}
      />
    );
  }
  if (!rfq) return <LoadingState label="Loading RFQ..." />;

  const latest = quotation?.versions.at(-1);
  const current = quotation ? getCurrentVersion(quotation) : undefined;
  const isEditable =
    rfq.status === "published" &&
    !isPastDeadline &&
    !current?.decision &&
    current?.status !== "withdrawn";
  // Allowed until the buyer decides, also after the deadline.
  const canWithdraw =
    rfq.status === "published" &&
    current?.status === "submitted" &&
    !current.decision;
  const itemErrors = form.items.map(validateItem);
  const isValid = itemErrors.every((errors) => Object.keys(errors).length === 0);

  /** Saves the form and returns where it was stored. */
  async function save(): Promise<{ quotationId: string; versionId: string }> {
    const items = form.items.map(toItem);
    const notes = form.notes.trim() || null;
    const validUntil = form.validUntil ? toEndOfDay(form.validUntil) : null;
    if (!quotation || !latest) {
      const created = await createQuotation(rfqId, {
        supplier_organization_id: organizationId,
        notes: notes ?? undefined,
        valid_until: validUntil ?? undefined,
        items,
      });
      return { quotationId: created.id, versionId: created.versions[0].id };
    }
    // Submitted versions are never edited, so a change becomes a new version.
    const payload = { notes, valid_until: validUntil, items };
    const version =
      latest.status === "draft"
        ? await patchQuotationVersion(quotation.id, latest.id, payload)
        : await createQuotationRevision(quotation.id, payload);
    return { quotationId: quotation.id, versionId: version.id };
  }

  async function run(action: () => Promise<unknown>, message: string) {
    setIsActing(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      setShowErrors(false);
    } catch (error) {
      setActionError(errorMessage(error, "Something went wrong. Please try again."));
    }
    // Reload either way: part of the action may have been saved.
    await load();
    setConfirming(null);
    setIsActing(false);
  }

  function checkForm(): boolean {
    const isDatePast = form.validUntil !== "" && isPast(toEndOfDay(form.validUntil));
    const canSave = isValid && !isDatePast;
    setShowErrors(true);
    setValidUntilError(isDatePast ? "Choose today or a later date." : undefined);
    setNotice(null);
    setActionError(canSave ? null : "Check the highlighted fields.");
    return canSave;
  }

  const saveDraft = () => {
    if (checkForm()) {
      void run(save, "Draft saved. The buyer cannot see it until you submit it.");
    }
  };
  const submit = () =>
    run(async () => {
      const saved = await save();
      await submitQuotationVersion(saved.quotationId, saved.versionId);
    }, "Quotation submitted. The buyer has been notified.");
  const withdraw = () =>
    run(async () => {
      if (quotation && current) await withdrawQuotationVersion(quotation.id, current.id);
    }, "Quotation withdrawn.");

  const setItem = (index: number, change: Partial<ItemForm>) =>
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, position) =>
        position === index ? { ...item, ...change } : item
      ),
    }));

  const messages = (
    <>
      {notice && <Alert tone="success">{notice}</Alert>}
      {actionError && <Alert tone="error">{actionError}</Alert>}
    </>
  );

  const withdrawButton = canWithdraw && (
    <Button
      variant="danger-ghost"
      className="sm:ml-auto"
      onClick={() => setConfirming("withdraw")}
      disabled={isActing}
    >
      Withdraw quotation
    </Button>
  );

  return (
    <div className="space-y-4">
      {!isEditable && messages}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              <Link href={`/dashboard/rfqs/${rfq.id}`} className="hover:text-teal-700 hover:underline">
                {rfq.title}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Deliver to {rfq.delivery_location || "a location not provided"} · Deadline{" "}
              {rfq.submission_deadline ? formatDateTime(rfq.submission_deadline) : "not set"}
            </p>
          </div>
          <StatusBadge status={rfq.status} />
        </div>

        <div className="mt-5">
          {isEditable ? (
            <form
              noValidate
              className="space-y-5"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                if (checkForm()) setConfirming("submit");
              }}
            >
              {isExpired && current && (
                <Alert tone="warning">
                  Version {current.version_number} has expired, so the buyer cannot accept it.
                  Submit a new version with a later date.
                </Alert>
              )}
              {latest?.status === "submitted" && !isExpired && (
                <Alert>
                  Version {latest.version_number} is with the buyer. Submitting a change replaces it.
                </Alert>
              )}
              {latest?.status === "draft" && current && (
                <Alert>
                  You are editing a draft. The buyer still sees version {current.version_number}.
                </Alert>
              )}
              {form.items.map((item, index) => (
                <ItemFields
                  key={item.rfqItemId}
                  item={item}
                  errors={showErrors ? itemErrors[index] : {}}
                  rfq={rfq}
                  disabled={isActing}
                  onChange={(change) => setItem(index, change)}
                />
              ))}
              {isValid && form.items.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <QuotationTotals
                    items={form.items.map((item) => {
                      const value = toItem(item);
                      return { ...value, tax_percent: value.tax_percent ?? 0 };
                    })}
                  />
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
                <FormField label="Notes for the buyer" htmlFor="quotation-notes">
                  <Textarea
                    id="quotation-notes"
                    value={form.notes}
                    disabled={isActing}
                    placeholder="Delivery terms, storage, packaging"
                    onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  />
                </FormField>
                <FormField
                  label="Price valid until"
                  htmlFor="quotation-valid-until"
                  error={validUntilError}
                >
                  <Input
                    id="quotation-valid-until"
                    type="date"
                    value={form.validUntil}
                    hasError={Boolean(validUntilError)}
                    aria-invalid={Boolean(validUntilError)}
                    disabled={isActing}
                    onChange={(event) => setForm({ ...form, validUntil: event.target.value })}
                  />
                </FormField>
              </div>
              {/* Beside the buttons, so the result is in view on a long form. */}
              {messages}
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-5">
                <Button type="submit" disabled={isActing}>
                  {current ? "Submit new version" : "Submit quotation"}
                </Button>
                <Button variant="outline" onClick={saveDraft} disabled={isActing}>
                  Save draft
                </Button>
                {withdrawButton}
              </div>
            </form>
          ) : (
            <>
              <QuotationSummary rfq={rfq} version={current} isPastDeadline={isPastDeadline} isExpired={isExpired} />
              {canWithdraw && <div className="mt-4 flex">{withdrawButton}</div>}
            </>
          )}
        </div>
      </Card>

      {quotation && quotation.versions.length > 1 && (
        <Card className="p-4 sm:p-6">
          <h3 className="font-semibold text-slate-900">Versions</h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {quotation.versions.toReversed().map((version) => (
              <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="text-slate-700">
                  <span className="font-medium text-slate-900">Version {version.version_number}</span>
                  {" · "}
                  {version.submitted_at
                    ? `Submitted ${formatDateTime(version.submitted_at)}`
                    : `Started ${formatDateTime(version.created_at)}`}
                </span>
                {version.status === "submitted" && version.id !== current?.id ? (
                  <span className="text-slate-500">Replaced</span>
                ) : (
                  <StatusBadge status={version.decision || version.status} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmationDialog
        open={confirming === "submit"}
        onClose={() => {
          if (!isActing) setConfirming(null);
        }}
        onConfirm={() => void submit()}
        isLoading={isActing}
        destructive={false}
        title="Submit this quotation?"
        description="The buyer will be notified and can accept it straight away. You can still replace or withdraw it until they decide."
        confirmLabel="Submit quotation"
        cancelLabel="Keep editing"
      />
      <ConfirmationDialog
        open={confirming === "withdraw"}
        onClose={() => {
          if (!isActing) setConfirming(null);
        }}
        onConfirm={() => void withdraw()}
        isLoading={isActing}
        title="Withdraw your quotation?"
        description="The buyer can no longer accept it, and you cannot quote on this RFQ again."
        confirmLabel="Withdraw quotation"
        cancelLabel="Keep it"
      />
    </div>
  );
}

function ItemFields({
  item,
  errors,
  rfq,
  disabled,
  onChange,
}: {
  item: ItemForm;
  errors: ItemErrors;
  rfq: Rfq;
  disabled: boolean;
  onChange: (change: Partial<ItemForm>) => void;
}) {
  const requested = rfq.items?.find((entry) => String(entry.id) === item.rfqItemId);
  const field = (
    name: Exclude<keyof ItemForm, "rfqItemId">,
    label: string,
    inputProps: React.ComponentProps<"input">
  ) => {
    const id = `${name}-${item.rfqItemId}`;
    return (
      <FormField label={label} htmlFor={id} error={errors[name]}>
        <Input
          id={id}
          value={item[name]}
          disabled={disabled}
          hasError={Boolean(errors[name])}
          aria-invalid={Boolean(errors[name])}
          onChange={(event) => onChange({ [name]: event.target.value })}
          {...inputProps}
        />
      </FormField>
    );
  };

  return (
    <fieldset className="rounded-lg border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-900">
        {requested?.product_name || `RFQ item ${item.rfqItemId}`}
      </legend>
      {requested && (
        <p className="mb-3 text-sm text-slate-600">
          Requested: {Number(requested.required_quantity).toLocaleString()} {requested.unit}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {field("quantity", "Quantity", { type: "number", min: "0.001", step: "0.001" })}
        {field("unitPrice", "Unit price", { type: "number", min: "0", step: "0.01", placeholder: "0.00" })}
        {field("currency", "Currency", { maxLength: 3, className: "uppercase" })}
        {field("tax", "Tax %", { type: "number", min: "0", max: "100", step: "0.01" })}
        {field("leadTime", "Lead time (days)", { type: "number", min: "0", step: "1", placeholder: "Optional" })}
      </div>
    </fieldset>
  );
}

function describeOutcome(
  rfq: Rfq,
  version: QuotationVersion,
  isPastDeadline: boolean,
  isExpired: boolean
): string {
  if (version.decision === "accepted") {
    return "Your quotation was accepted. The buyer awarded you this RFQ.";
  }
  if (version.decision === "rejected") return "Your quotation was rejected.";
  if (rfq.status === "awarded") return "This RFQ was awarded to another supplier.";
  if (rfq.status !== "published") {
    return `This RFQ is ${rfq.status}. No quotation was accepted.`;
  }
  if (version.status === "withdrawn") {
    return "You withdrew this quotation. You cannot quote on this RFQ again.";
  }
  if (isExpired) return "Your quotation has expired, so the buyer cannot accept it.";
  return isPastDeadline
    ? "The deadline has passed. Your quotation is with the buyer."
    : "Your quotation is with the buyer.";
}

// Read-only view once quoting has ended. It shows the version the buyer decided
// on, not a revision that was never submitted.
function QuotationSummary({
  rfq,
  version,
  isPastDeadline,
  isExpired,
}: {
  rfq: Rfq;
  version: QuotationVersion | undefined;
  isPastDeadline: boolean;
  isExpired: boolean;
}) {
  if (!version) {
    return (
      <EmptyState
        title="Quoting has ended"
        description={
          rfq.status === "published"
            ? "The deadline for this RFQ has passed."
            : `This RFQ is ${rfq.status}, and this organization did not submit a quotation.`
        }
      />
    );
  }
  return (
    <div className="space-y-4">
      <Alert tone={version.decision === "accepted" ? "success" : "info"}>
        {describeOutcome(rfq, version, isPastDeadline, isExpired)}
        {version.decision === "accepted" && (
          <>
            {" "}
            <Link href="/dashboard/orders" className="font-semibold underline">
              View your orders
            </Link>
          </>
        )}
      </Alert>
      <p className="text-sm text-slate-600">
        Version {version.version_number} · Submitted {formatDateTime(version.submitted_at)}
        {version.valid_until && ` · Valid until ${formatDay(version.valid_until)}`}
      </p>
      <QuotationItemsTable items={version.items ?? []} rfqItems={rfq.items} />
      {version.notes && <p className="text-sm text-slate-700">Notes: {version.notes}</p>}
    </div>
  );
}
