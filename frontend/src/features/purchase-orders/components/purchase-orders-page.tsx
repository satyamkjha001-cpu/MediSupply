"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { useAuth } from "@/contexts/auth-context";
import {
  formatAmount,
  formatOrderDate,
} from "@/features/purchase-orders/format";
import { getPurchaseOrders } from "@/features/purchase-orders/services/purchase-order.service";
import type { PurchaseOrderList } from "@/types/purchase-order";

export default function PurchaseOrdersPage() {
  const { user } = useAuth();
  const isSupplier = user?.platform_role === "supplier";
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PurchaseOrderList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      setResult(await getPurchaseOrders(page));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load purchase orders."
      );
    }
  }, [page]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrders());
  }, [loadOrders]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Purchase orders"
        description={
          isSupplier
            ? "Orders created when buyers accepted your quotations."
            : "Orders created when you accepted a quotation."
        }
      />
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4 sm:p-5">
            <ErrorState
              title="Purchase orders unavailable"
              description={error}
              action={
                <Button type="button" variant="outline" onClick={() => void loadOrders()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : !result ? (
          <LoadingState label="Loading purchase orders..." />
        ) : result.orders.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              title="No purchase orders yet"
              description={
                isSupplier
                  ? "An order appears here when a buyer accepts your quotation."
                  : "An order appears here when you accept a quotation."
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Order</th>
                    <th scope="col" className="px-4 py-3">{isSupplier ? "Buyer" : "Supplier"}</th>
                    <th scope="col" className="px-4 py-3">Created</th>
                    <th scope="col" className="px-4 py-3 text-right">Total with tax</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/orders/${encodeURIComponent(order.id)}`}
                          className="font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <p className="mt-1 max-w-md truncate text-xs text-slate-500">{order.rfq_title}</p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {isSupplier ? order.buyer_organization_name : order.supplier_organization_name}
                      </td>
                      <td className="px-4 py-4 text-slate-600">{formatOrderDate(order.created_at)}</td>
                      <td className="px-4 py-4 text-right tabular-nums text-slate-900">
                        {order.totals.map((total) => (
                          <p key={total.currency}>{formatAmount(total.total, total.currency)}</p>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={result.pagination.page}
              totalPages={result.pagination.totalPages}
              totalRecords={result.pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
