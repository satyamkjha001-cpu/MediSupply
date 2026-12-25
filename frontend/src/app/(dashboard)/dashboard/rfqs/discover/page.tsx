"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/common/status-badge";
import { LoadingState } from "@/components/common/loading-state";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import { discoverSupplierRfqs } from "@/features/rfqs/services/rfq.service";
import type { OrganizationMembership } from "@/types/organization";
import type { Rfq, RfqPagination } from "@/types/rfq";

function formatDate(value: string | null): string {
  if (!value) return "No deadline";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : date.toLocaleDateString();
}

export default function RfqDiscoveryPage() {
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [pagination, setPagination] = useState<RfqPagination | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSequence = useRef(0);

  const loadOrganizations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Discovery is open only to approved supplier organizations.
      const result = (await getMyOrganizations()).filter((organization) =>
        organization.verifications.some(
          (verification) =>
            verification.role_type === "supplier" &&
            verification.status === "approved"
        )
      );
      setOrganizations(result);
      setOrganizationId((current) => current || result[0]?.id || "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load organizations.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadRfqs = useCallback(async () => {
    if (!organizationId) return;
    // Ignore answers that arrive after a newer search has started.
    const sequence = ++loadSequence.current;
    setIsLoading(true);
    setError(null);
    try {
      const result = await discoverSupplierRfqs(
        organizationId,
        page,
        10,
        search,
        location
      );
      if (sequence !== loadSequence.current) return;
      setRfqs(result.rfqs);
      setPagination(result.pagination);
    } catch (loadError) {
      if (sequence !== loadSequence.current) return;
      setError(loadError instanceof Error ? loadError.message : "Unable to load published RFQs.");
    } finally {
      if (sequence === loadSequence.current) setIsLoading(false);
    }
  }, [organizationId, page, search, location]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrganizations());
  }, [loadOrganizations]);

  useEffect(() => {
    if (organizationId) void Promise.resolve().then(() => loadRfqs());
  }, [organizationId, loadRfqs]);

  if (isLoading && organizations.length === 0) {
    return <LoadingState label="Loading RFQ discovery..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Supplier workspace"
        title="Discover RFQs"
        description="Browse published public RFQs and private RFQs to which your organization was invited."
      />
      {error && (
        <ErrorState
          title="RFQ discovery unavailable"
          description={error}
          action={<Button type="button" variant="outline" onClick={() => organizations.length ? void loadRfqs() : void loadOrganizations()}>Retry</Button>}
        />
      )}
      {organizations.length > 0 && (
        <Card className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
          <select
            value={organizationId}
            onChange={(event) => { setOrganizationId(event.target.value); setPage(1); }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>{organization.name || "Unnamed organization"}</option>
            ))}
          </select>
          <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search title" />
          <Input value={location} onChange={(event) => { setLocation(event.target.value); setPage(1); }} placeholder="Delivery location" />
        </Card>
      )}
      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingState label="Loading published RFQs..." />
        ) : rfqs.length === 0 ? (
          <div className="p-5">
            {!error && organizations.length === 0 ? (
              <EmptyState title="Approved supplier organization required" description="RFQs appear here once an administrator approves your supplier organization." />
            ) : (
              <EmptyState title="No published RFQs" description="No accessible RFQs match these criteria." />
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100">
              {rfqs.map((rfq) => (
                <div key={rfq.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div>
                    <Link href={`/dashboard/rfqs/${encodeURIComponent(rfq.id)}`} className="font-semibold text-slate-900 hover:text-teal-700">
                      {rfq.title}
                    </Link>
                    <p className="mt-1 text-sm text-slate-500">{rfq.delivery_location || "Delivery location not provided"}</p>
                    <p className="mt-1 text-xs text-slate-500">Deadline: {formatDate(rfq.submission_deadline)}</p>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge status={rfq.status} />
                    <StatusBadge status={rfq.visibility} />
                  </div>
                </div>
              ))}
            </div>
            {pagination && pagination.totalPages > 0 && (
              <Pagination page={pagination.page} totalPages={pagination.totalPages} totalRecords={pagination.total} onPageChange={setPage} />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
