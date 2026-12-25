import type { OrganizationMembership } from "@/types/organization";
import type { QuotationDetail, QuotationItem } from "@/types/quotation";

type PricedItem = Pick<
  QuotationItem,
  "offered_quantity" | "unit_price" | "currency" | "tax_percent"
>;

export interface CurrencyTotal {
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
}

/** One total per currency; amounts in different currencies are never added. */
export function calculateTotals(items: PricedItem[]): CurrencyTotal[] {
  const totals = new Map<string, CurrencyTotal>();
  for (const item of items) {
    const currency = item.currency.toUpperCase();
    // Rounded per line, as on the purchase order.
    const subtotal = roundMoney(item.offered_quantity * item.unit_price);
    const tax = roundMoney((subtotal * (item.tax_percent ?? 0)) / 100);
    const entry = totals.get(currency) ?? { currency, subtotal: 0, tax: 0, total: 0 };
    entry.subtotal += subtotal;
    entry.tax += tax;
    entry.total += subtotal + tax;
    totals.set(currency, entry);
  }
  return [...totals.values()];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value: string | null): string {
  if (!value) return "Not provided";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDay(value: string | null): string {
  if (!value) return "Not provided";
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** The moment a chosen day ends for this user, so an offer lasts the whole day. */
export function toEndOfDay(day: string): string {
  return new Date(`${day}T23:59:59.999`).toISOString();
}

/** The user's local day, in the form a date input needs. */
export function toDateInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isPast(value: string | null): boolean {
  return value !== null && new Date(value).getTime() < Date.now();
}

/** The latest version that was sent to the buyer. Drafts are still private. */
export function getCurrentVersion(quotation: QuotationDetail) {
  return quotation.versions
    .filter((version) => version.status !== "draft")
    .at(-1);
}

export function approvedOrganizations(
  organizations: OrganizationMembership[],
  role: "buyer" | "supplier"
): OrganizationMembership[] {
  return organizations.filter((organization) =>
    organization.verifications.some(
      (verification) =>
        verification.role_type === role && verification.status === "approved"
    )
  );
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
