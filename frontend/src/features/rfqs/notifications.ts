import type { Notification } from "@/types/rfq";

/** Sent after notifications change, so the count in the header stays correct. */
export const NOTIFICATIONS_CHANGED = "medisupply:notifications-changed";

/** Where a notification leads. Payloads are free-form JSON, so check each value. */
export function notificationLink(
  { type, payload }: Notification
): { href: string; label: string } | null {
  const { rfqId, purchaseOrderId } = payload ?? {};
  if (typeof purchaseOrderId === "string") {
    return {
      href: `/dashboard/orders/${encodeURIComponent(purchaseOrderId)}`,
      label: "View purchase order",
    };
  }
  if (typeof rfqId !== "string") return null;
  return {
    href: `/dashboard/quotations?rfqId=${encodeURIComponent(rfqId)}`,
    label: type === "rfq.invitation" ? "View RFQ" : "View quotation",
  };
}
