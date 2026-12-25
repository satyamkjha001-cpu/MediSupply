"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { LoadingState } from "@/components/common/loading-state";
import {
  getAdminDashboardData,
  type AdminDashboardData,
} from "@/features/admin/services/admin-dashboard.service";

import type { PendingVerification } from "@/types/organization";


function formatDate(date: string | null | undefined): string {
  if (!date) return "Date unavailable";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate);
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">
            {value}
          </p>
          <p className="mt-2 text-xs text-gray-500">{description}</p>
        </div>

        <div className="rounded-lg bg-blue-50 p-3">
          <Icon className="h-5 w-5 text-blue-600" />
        </div>
      </div>
    </div>
  );
}

function VerificationRow({
  application,
}: {
  application: PendingVerification;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-gray-100 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium text-gray-900">
          {application.organization_name}
        </p>

        <p className="mt-1 truncate text-sm text-gray-500">
          {application.organization_email}
        </p>

        <p className="mt-1 text-xs text-gray-400">
          <span className="capitalize">{application.role_type}</span> ·
          Submitted: {formatDate(application.submitted_at)}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium capitalize text-amber-700">
          {application.status}
        </span>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  // Loaded in the browser: the session cookie is not available to server code.
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);

  useEffect(() => {
    let active = true;
    void getAdminDashboardData().then((data) => {
      if (active) setDashboard(data);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!dashboard) {
    return <LoadingState label="Loading platform overview..." />;
  }

  const pending = dashboard.pendingVerifications;

  const sortedPending = [...(pending ?? [])].sort(
    (a, b) => {
      const dateA = a.submitted_at
        ? new Date(a.submitted_at).getTime()
        : 0;

      const dateB = b.submitted_at
        ? new Date(b.submitted_at).getTime()
        : 0;

      return dateA - dateB;
    },
  );

  const displayed = sortedPending.slice(0, 10);

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section>
        <p className="text-sm font-medium text-blue-600">
          Platform Administration
        </p>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
          Admin Dashboard
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Monitor organizations, supplier partners, and pending
          verification requests.
        </p>
      </section>

      {/* Metrics */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          title="Total Organizations"
          value={
            dashboard.organizationCount === null
              ? "—"
              : dashboard.organizationCount
          }
          description="Organizations registered on the platform"
          icon={Building2}
        />

        <MetricCard
          title="Supplier Partners"
          value={dashboard.approvedSupplierCount ?? "—"}
          description="Approved supplier organizations"
          icon={Truck}
        />

        <MetricCard
          title="Pending Verifications"
          value={pending === null ? "—" : pending.length}
          description="Buyer and supplier applications awaiting review"
          icon={ClipboardCheck}
        />
      </section>

      {/* Verification queue */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Verification Queue
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Buyer and supplier applications currently awaiting verification.
            </p>
          </div>

          <Link
            href="/admin/verifications"
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View verification section
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="p-5">
          {pending === null ? (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
              Unable to load verification data. Check the
              backend connection and API response.
            </div>
          ) : displayed.length === 0 ? (
            <div className="py-10 text-center">
              <ShieldCheck className="mx-auto h-9 w-9 text-gray-300" />

              <h3 className="mt-3 font-medium text-gray-900">
                No pending verifications
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                There are currently no applications awaiting
                review.
              </p>
            </div>
          ) : (
            <div>
              {displayed.map((application) => (
                <VerificationRow
                  key={application.verification_id}
                  application={application}
                />
              ))}

              {pending.length > 10 && (
                <p className="pt-4 text-center text-sm text-gray-500">
                  Showing 10 of {pending.length} pending applications.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Management shortcuts */}
      <section>
        <div className="mb-4">
          <h2 className="font-semibold text-gray-900">
            Platform Management
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Navigate to the available administration sections.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Link
            href="/admin/organizations"
            className="group rounded-xl border border-gray-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
          >
            <Building2 className="h-6 w-6 text-blue-600" />

            <h3 className="mt-4 font-semibold text-gray-900">
              Organizations
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              View and manage registered organizations.
            </p>

            <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600">
              Open section
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>

          <Link
            href="/admin/verifications"
            className="group rounded-xl border border-gray-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
          >
            <ClipboardCheck className="h-6 w-6 text-amber-600" />

            <h3 className="mt-4 font-semibold text-gray-900">
              Verifications
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Access the verification section.
            </p>

            <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600">
              Open section
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>

          <Link
            href="/admin/organizations"
            className="group rounded-xl border border-gray-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
          >
            <Package className="h-6 w-6 text-purple-600" />

            <h3 className="mt-4 font-semibold text-gray-900">
              Organization Records
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Inspect organization records from the platform.
            </p>

            <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600">
              Open section
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </div>
      </section>

      {/* Data availability */}
      {(dashboard.organizationCount === null ||
        dashboard.approvedSupplierCount === null ||
        pending === null) && (
        <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

          <div>
            <h3 className="text-sm font-semibold text-amber-900">
              Some dashboard data is unavailable
            </h3>

            <p className="mt-1 text-sm text-amber-800">
              One or more API requests failed. Available metrics are
              still displayed, but unavailable values are not
              replaced with sample data.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
