"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import { getOrganizationRfqs } from "@/features/rfqs/services/rfq.service";
import type { OrganizationMembership } from "@/types/organization";
import type { Rfq, RfqPagination } from "@/types/rfq";

function formatDate(value: string | null): string {
  if (!value) return "No deadline";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function RfqsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const created = searchParams.get("created") === "1";
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [pagination, setPagination] = useState<RfqPagination | null>(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrganizations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getMyOrganizations();
      setOrganizations(result);
      setOrganizationId((current) => current || result[0]?.id || "");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load your organizations."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadRfqs = useCallback(async (refresh = false) => {
    if (!organizationId) return;
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      const result = await getOrganizationRfqs(organizationId, page, 10);
      setRfqs(result.rfqs);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load RFQs."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [organizationId, page]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrganizations());
  }, [loadOrganizations]);

  useEffect(() => {
    if (organizationId) {
      void Promise.resolve().then(() => loadRfqs());
    }
  }, [organizationId, page, loadRfqs]);

  function changeOrganization(id: string) {
    setOrganizationId(id);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {created && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          RFQ created successfully.
        </div>
      )}
      <PageHeader
        eyebrow="Procurement"
        title="Requests for quotation"
        description="Review RFQs created by your buyer organization."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadRfqs(true)}
              isLoading={isRefreshing}
              disabled={!organizationId}
            >
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              type="button"
              onClick={() => router.push("/dashboard/rfqs/create")}
              disabled={!organizationId}
            >
              Create RFQ
            </Button>
          </>
        }
      />

      {organizations.length > 0 && (
        <Card className="p-4 sm:p-5">
          <label
            htmlFor="rfq-organization"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Buyer organization
          </label>
          <select
            id="rfq-organization"
            value={organizationId}
            onChange={(event) => changeOrganization(event.target.value)}
            className="h-10 w-full max-w-md rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name || "Unnamed organization"}
              </option>
            ))}
          </select>
        </Card>
      )}

      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4 sm:p-5">
            <ErrorState
              title="RFQs unavailable"
              description={error}
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    organizations.length === 0
                      ? void loadOrganizations()
                      : void loadRfqs(true)
                  }
                >
                  Retry
                </Button>
              }
            />
          </div>
        ) : isLoading ? (
          <LoadingState label="Loading RFQs..." />
        ) : organizations.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              title="No buyer organization found"
              description="Join or create an organization before creating and managing RFQs."
              action={
                <Button
                  type="button"
                  onClick={() => router.push("/dashboard/organizations")}
                >
                  View organizations
                </Button>
              }
            />
          </div>
        ) : rfqs.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              title="No RFQs yet"
              description="RFQs created by this buyer organization will appear here."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">RFQ</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rfqs.map((rfq) => (
                    <tr key={rfq.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/rfqs/${encodeURIComponent(rfq.id)}`}
                          className="font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                        >
                          {rfq.title}
                        </Link>
                        {rfq.description && (
                          <p className="mt-1 max-w-md truncate text-xs text-slate-500">
                            {rfq.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={rfq.status} />
                      </td>
                      <td className="px-4 py-4 capitalize text-slate-600">
                        {rfq.visibility}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {formatDate(rfq.submission_deadline)}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {formatDate(rfq.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && pagination.totalPages > 0 && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalRecords={pagination.total}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}

export default function RfqsPage() {
  return (
    <Suspense
      fallback={<LoadingState label="Loading RFQ workspace..." />}
    >
      <RfqsContent />
    </Suspense>
  );
}
