"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth-context";
import {
  getPlatformSummary,
  getWorkspaceSummary,
  type PlatformSummary,
  type WorkspaceSummary,
} from "@/features/dashboard/services/dashboard.service";
import { formatAmount } from "@/features/purchase-orders/format";
import { formatDay } from "@/features/quotations/quotation-utils";

const primaryLinkClass =
  "inline-flex h-10 items-center rounded-lg bg-[#0f2942] px-4 text-sm font-medium text-white transition-colors hover:bg-[#163a5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942] focus-visible:ring-offset-2";

/** Loads once in the browser, where the session cookie is available. */
function useSummary<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Unable to load the dashboard."
      );
    }
  }, [load]);
  useEffect(() => {
    void Promise.resolve().then(() => reload());
  }, [reload]);
  return { data, error, reload };
}

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user.first_name}`}
        description={
          user.platform_role === "admin"
            ? "The state of the platform."
            : user.platform_role === "supplier"
              ? "RFQs you can quote on and the orders you have won."
              : "Your RFQs and the orders they led to."
        }
      />
      {user.platform_role === "admin" ? (
        <AdminDashboard />
      ) : (
        <WorkspaceDashboard role={user.platform_role} />
      )}
    </div>
  );
}

const loadBuyer = () => getWorkspaceSummary("buyer");
const loadSupplier = () => getWorkspaceSummary("supplier");

function WorkspaceDashboard({ role }: { role: "buyer" | "supplier" }) {
  const { data, error, reload } = useSummary<WorkspaceSummary>(
    role === "buyer" ? loadBuyer : loadSupplier
  );
  if (error) return <DashboardError message={error} onRetry={reload} />;
  if (!data) return <DashboardSkeleton />;

  const isBuyer = role === "buyer";
  const rfqListHref = isBuyer ? "/dashboard/rfqs" : "/dashboard/rfqs/discover";
  return (
    <>
      <NextStep role={role} summary={data} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel
          title={isBuyer ? "Your RFQs" : "Open RFQs"}
          count={data.rfqTotal}
          href={rfqListHref}
        >
          {data.rfqs.length === 0 ? (
            <EmptyRow>
              {isBuyer ? "You have not created an RFQ yet." : "No RFQs are open to you right now."}
            </EmptyRow>
          ) : (
            data.rfqs.map((rfq) => (
              <Row
                key={rfq.id}
                href={`/dashboard/rfqs/${rfq.id}`}
                title={rfq.title}
                detail={
                  rfq.submission_deadline
                    ? `Deadline ${formatDay(rfq.submission_deadline)}`
                    : "No deadline"
                }
              >
                <StatusBadge status={rfq.status} />
              </Row>
            ))
          )}
        </Panel>
        <Panel title="Purchase orders" count={data.orderTotal} href="/dashboard/orders">
          {data.orders.length === 0 ? (
            <EmptyRow>
              {isBuyer
                ? "Accept a quotation to create your first order."
                : "Orders appear here when a buyer accepts your quotation."}
            </EmptyRow>
          ) : (
            data.orders.map((order) => (
              <Row
                key={order.id}
                href={`/dashboard/orders/${order.id}`}
                title={order.order_number}
                detail={isBuyer ? order.supplier_organization_name : order.buyer_organization_name}
              >
                <span className="text-right text-sm font-medium tabular-nums text-slate-900">
                  {order.totals.map((total) => (
                    <span key={total.currency} className="block">
                      {formatAmount(total.total, total.currency)}
                    </span>
                  ))}
                </span>
              </Row>
            ))
          )}
        </Panel>
      </div>
    </>
  );
}

// The one thing that moves this account forward, from first sign-in onwards.
function NextStep({
  role,
  summary,
}: {
  role: "buyer" | "supplier";
  summary: WorkspaceSummary;
}) {
  const statuses = summary.organizations.flatMap((organization) =>
    organization.verifications
      .filter((verification) => verification.role_type === role)
      .map((verification) => verification.status)
  );
  let step: { title: string; text: string; href: string; action: string };
  if (statuses.length === 0) {
    step = {
      title: `Set up your ${role} organization`,
      text: "Add your company and its licence documents, so an administrator can approve it.",
      href: "/dashboard/organizations/onboarding",
      action: "Start setup",
    };
  } else if (!statuses.includes("approved")) {
    step = statuses.includes("pending")
      ? {
          title: "Waiting for approval",
          text: "An administrator is reviewing your organization. Check that your documents are uploaded.",
          href: "/dashboard/organizations",
          action: "View status",
        }
      : {
          title: "Your organization needs attention",
          text: "It is not approved. Open it to see why and what you can do.",
          href: "/dashboard/organizations",
          action: "View details",
        };
  } else if (role === "buyer") {
    step =
      summary.rfqTotal === 0
        ? {
            title: "Create your first RFQ",
            text: "List the products you need, and suppliers will send you prices.",
            href: "/dashboard/rfqs/create",
            action: "Create RFQ",
          }
        : {
            title: "Need something new?",
            text: "Create an RFQ, or compare the quotations you have received.",
            href: "/dashboard/rfqs/create",
            action: "Create RFQ",
          };
  } else {
    step = {
      title: summary.rfqTotal > 0 ? "Buyers are waiting for prices" : "You are ready to quote",
      text:
        summary.rfqTotal > 0
          ? `You can quote on ${summary.rfqTotal} open ${summary.rfqTotal === 1 ? "RFQ" : "RFQs"}.`
          : "New RFQs will appear here as buyers publish them.",
      href: "/dashboard/rfqs/discover",
      action: "Find RFQs",
    };
  }

  return (
    <Card className="flex flex-col gap-4 border-teal-200 bg-teal-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-semibold text-slate-950">{step.title}</h2>
        <p className="mt-1 text-sm text-slate-700">{step.text}</p>
      </div>
      <Link href={step.href} className={`${primaryLinkClass} shrink-0 self-start sm:self-auto`}>
        {step.action}
      </Link>
    </Card>
  );
}

function Panel({
  title,
  count,
  href,
  children,
}: {
  title: string;
  count: number;
  href: string;
  children: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold text-slate-950">
          {title} <span className="font-normal text-slate-500">({count})</span>
        </h2>
        <Link
          href={href}
          aria-label={`View all: ${title}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:underline"
        >
          View all
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </Card>
  );
}

function Row({
  href,
  title,
  detail,
  children,
}: {
  href: string;
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-slate-900">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-slate-500">{detail}</span>
      </span>
      <span className="shrink-0">{children}</span>
    </Link>
  );
}

function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-slate-600">{children}</p>;
}

function AdminDashboard() {
  const { data, error, reload } = useSummary<PlatformSummary>(getPlatformSummary);
  if (error) return <DashboardError message={error} onRetry={reload} />;
  if (!data) return <DashboardSkeleton />;
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Organizations", value: data.organizations },
          { label: "Suppliers", value: data.suppliers },
          { label: "Catalog products", value: data.products },
        ].map((metric) => (
          <Card key={metric.label} className="p-5">
            <dt className="text-sm text-slate-600">{metric.label}</dt>
            <dd className="mt-2 text-3xl font-bold tabular-nums text-slate-950">
              {metric.value.toLocaleString()}
            </dd>
          </Card>
        ))}
      </dl>
      <EmptyState
        title="Review organizations"
        description="Approve or reject organizations waiting for verification."
        action={
          <Link href="/admin/verifications" className={primaryLinkClass}>
            Open verifications
          </Link>
        }
      />
    </>
  );
}

function DashboardError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => Promise<void>;
}) {
  return (
    <ErrorState
      title="Dashboard unavailable"
      description={message}
      action={<Button variant="outline" onClick={() => void onRetry()}>Retry</Button>}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading your dashboard...</span>
      <Skeleton className="h-24" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
