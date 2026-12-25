"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  formatAmount,
  formatOrderDate,
  formatQuantity,
} from "@/features/purchase-orders/format";
import { getPurchaseOrder } from "@/features/purchase-orders/services/purchase-order.service";
import { ApiError } from "@/lib/api/api-error";
import type { PurchaseOrderDetail } from "@/types/purchase-order";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

const backLink = (
  <Link
    href="/dashboard/orders"
    className="inline-flex h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
  >
    Back to orders
  </Link>
);

export default function PurchaseOrderDetails() {
  const { id } = useParams<{ id: string }>();
  const isValidId = /^[1-9]\d*$/.test(id);
  const [order, setOrder] = useState<PurchaseOrderDetail | null>(null);
  const [isNotFound, setIsNotFound] = useState(!isValidId);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!isValidId) return;
    setError(null);
    try {
      setOrder(await getPurchaseOrder(id));
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.statusCode === 404) {
        setIsNotFound(true);
      } else {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load this purchase order."
        );
      }
    }
  }, [id, isValidId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrder());
  }, [loadOrder]);

  if (isNotFound) {
    return (
      <EmptyState
        title="Purchase order not found"
        description="It does not exist, or your organization cannot see it."
        action={backLink}
      />
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Purchase order unavailable"
        description={error}
        action={
          <Button type="button" variant="outline" onClick={() => void loadOrder()}>
            Retry
          </Button>
        }
      />
    );
  }
  if (!order) return <LoadingState label="Loading purchase order..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Purchase order"
        title={order.order_number}
        description={`Created ${formatOrderDate(order.created_at)}`}
        actions={backLink}
      />

      <Card className="p-4 sm:p-6">
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <Field label="Buyer">{order.buyer_organization_name}</Field>
          <Field label="Supplier">{order.supplier_organization_name}</Field>
          <Field label="Delivery location">
            {order.delivery_location || "Not provided"}
          </Field>
          <Field label="RFQ">
            <Link
              href={`/dashboard/rfqs/${encodeURIComponent(order.rfq_id)}`}
              className="text-teal-700 hover:underline"
            >
              {order.rfq_title}
            </Link>
          </Field>
          <Field label="Quotation">Version {order.quotation_version_number}</Field>
          <Field label="Supplier notes">{order.notes || "None"}</Field>
        </dl>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Item</th>
                <th scope="col" className="px-3 py-3 text-right">Quantity</th>
                <th scope="col" className="px-3 py-3 text-right">Unit price</th>
                <th scope="col" className="px-3 py-3 text-right">Tax</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3">Lead time</th>
                <th scope="col" className="px-3 py-3 text-right">Before tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.product_name}</p>
                    {item.specifications && (
                      <p className="mt-1 text-xs text-slate-500">
                        {Object.entries(item.specifications)
                          .map(([key, value]) =>
                            `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`
                          )
                          .join(" · ")}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    {formatQuantity(item.quantity)} {item.unit}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatAmount(item.unit_price, item.currency)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{Number(item.tax_percent)}%</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {item.lead_time_days === null ? "Not provided" : `${item.lead_time_days} days`}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatAmount(item.line_subtotal, item.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-4 border-t border-slate-200 p-4">
          {order.totals.map((total) => (
            <dl key={total.currency} className="ml-auto max-w-xs space-y-1 text-sm tabular-nums text-slate-700">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatAmount(total.subtotal, total.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tax</dt>
                <dd>{formatAmount(total.tax, total.currency)}</dd>
              </div>
              <div className="flex justify-between font-semibold text-slate-950">
                <dt>Total</dt>
                <dd>{formatAmount(total.total, total.currency)}</dd>
              </div>
            </dl>
          ))}
        </div>
      </Card>
    </div>
  );
}
