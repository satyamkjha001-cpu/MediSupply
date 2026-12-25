"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSuppliers } from "@/features/suppliers/services/supplier.service";
import type { Supplier } from "@/types/supplier";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getSuppliers()
        .then((result) => {
          setSuppliers(result);
          setError(null);
        })
        .catch((loadError: unknown) => {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load suppliers."
          );
        }),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  const query = search.trim().toLowerCase();
  const visible = (suppliers ?? []).filter((supplier) =>
    [supplier.name, supplier.address].some((field) =>
      (field ?? "").toLowerCase().includes(query)
    )
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Suppliers"
        description="Approved supplier organizations on MediSupply."
      />
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-5">
            <ErrorState
              title="Suppliers unavailable"
              description={error}
              action={
                <Button type="button" variant="outline" onClick={() => void load()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : !suppliers ? (
          <LoadingState label="Loading suppliers..." />
        ) : (
          <>
            <div className="border-b border-slate-100 p-4 sm:p-5">
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or address"
                aria-label="Search suppliers"
              />
            </div>
            {visible.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={query ? "No suppliers match" : "No suppliers yet"}
                  description={
                    query
                      ? "Try a different search."
                      : "Supplier organizations appear here once an administrator approves them."
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visible.map((supplier) => (
                  <li
                    key={supplier.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{supplier.name}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {supplier.address || "Address not provided"}
                      </p>
                    </div>
                    <StatusBadge status={supplier.verification_status} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
