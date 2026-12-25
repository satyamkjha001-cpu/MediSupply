
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  ClipboardList,
  Package,
  Truck,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { PageHeader } from "@/components/common/page-header";
import { useAuth } from "@/contexts/auth-context";
import {
  getDashboardStats,
  type DashboardStats,
} from "@/features/dashboard/services/dashboard.service";

const quickActions = [
  {
    label: "Explore products",
    description: "Open the product catalog",
    href: "/dashboard/products",
    icon: Package,
  },
  {
    label: "View organizations",
    description: "Open organization management",
    href: "/dashboard/organizations",
    icon: Building2,
  },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.platform_role;
  // Buyers manage their own RFQs; suppliers discover published ones.
  const rfqHref =
    role === "buyer"
      ? "/dashboard/rfqs"
      : role === "supplier"
        ? "/dashboard/rfqs/discover"
        : null;
  const actions = rfqHref
    ? [
        {
          label: "Browse RFQs",
          description: "Open the RFQ workspace",
          href: rfqHref,
          icon: ClipboardList,
        },
        ...quickActions,
      ]
    : quickActions;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Procurement workspace"
        title="Dashboard"
        description="An overview of your product catalog, suppliers, and organizations."
        actions={
          rfqHref && (
            <Link
              href={rfqHref}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              View RFQs
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )
        }
      />

      <DashboardMetrics />

      <Card>
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
          <p className="mt-1 text-sm text-slate-500">
            Jump to a workspace section
          </p>
        </CardHeader>

        <CardContent className="space-y-2 p-3 sm:p-4">
          {actions.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    {action.label}
                  </span>

                  <span className="mt-0.5 block text-xs text-slate-500">
                    {action.description}
                  </span>
                </span>

                <ArrowUpRight
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-400 transition-colors group-hover:text-teal-700"
                />
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

// Loaded in the browser: the session cookie is not available to server code.
function DashboardMetrics() {
  const { user } = useAuth();
  const role = user?.platform_role;
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    if (!role) return;
    let active = true;
    void getDashboardStats(role).then((result) => {
      if (active) setStats(result);
    });
    return () => {
      active = false;
    };
  }, [role]);

  if (!stats) return <DashboardMetricsFallback />;

  const metrics = [
    {
      label: "Catalog products",
      ...stats.products,
      icon: Package,
      tone: "bg-amber-50 text-amber-800",
    },
    ...(stats.suppliers
      ? [
          {
            label: "Supplier partners",
            ...stats.suppliers,
            icon: Truck,
            tone: "bg-teal-50 text-teal-700",
          },
        ]
      : []),
    {
      label: role === "admin" ? "Organizations" : "Your organizations",
      ...stats.organizations,
      icon: Building2,
      tone: "bg-sky-50 text-sky-700",
    },
  ];

  return (
    <section
      aria-label="Summary metrics"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      {metrics.map((metric) => {
        const Icon = metric.icon;

        return (
          <Card key={metric.label} className="overflow-hidden">
            <CardContent className="flex items-start justify-between gap-4 p-5">
              <div>
                <p className="text-sm font-medium text-slate-600">
                  {metric.label}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
                  {metric.count != null
                    ? metric.count.toLocaleString("en-US")
                    : "—"}
                </p>

                <p
                  className={`mt-1 text-xs ${
                    metric.error ? "text-red-600" : "text-slate-500"
                  }`}
                >
                  {metric.error
                    ? "Unable to load data"
                    : "Live database count"}
                </p>
              </div>

              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${metric.tone}`}
              >
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

// Placeholder displayed while the database requests are running.
function DashboardMetricsFallback() {
  const placeholders = [
    { label: "Catalog products", tone: "bg-amber-50" },
    { label: "Supplier partners", tone: "bg-teal-50" },
    { label: "Organizations", tone: "bg-sky-50" },
  ];

  return (
    <section
      aria-label="Loading summary metrics"
      aria-busy="true"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      {placeholders.map((item) => (
        <Card key={item.label} className="overflow-hidden">
          <CardContent className="flex items-start justify-between gap-4 p-5">
            <div>
              <p className="text-sm font-medium text-slate-600">
                {item.label}
              </p>

              <div className="mt-3 h-9 w-20 animate-pulse rounded bg-slate-200" />

              <p className="mt-1 text-xs text-slate-500">
                Loading database count...
              </p>
            </div>

            <span
              className={`h-10 w-10 animate-pulse rounded-xl ${item.tone}`}
            />
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
