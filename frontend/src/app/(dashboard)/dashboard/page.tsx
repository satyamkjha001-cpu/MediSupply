
import { Suspense } from "react";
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
import { getDashboardStats } from "@/features/dashboard/services/dashboard.service";

type Stat = {
  count: number | null;
  error?: boolean | string | null;
};

const EMPTY_STAT: Stat = {
  count: null,
  error: true,
};

const quickActions = [
  {
    label: "Browse RFQs",
    description: "Open the RFQ workspace",
    href: "/j",
    icon: ClipboardList,
  },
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
  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Procurement workspace"
        title="Dashboard"
        description="An overview of your product catalog, suppliers, and organizations."
        actions={
          <Link
            href="/dashboard/rfqs"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            View RFQs
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        }
      />

      {/* Database requests are isolated inside this Suspense boundary. */}
      <Suspense fallback={<DashboardMetricsFallback />}>
        <DashboardMetrics />
      </Suspense>

      {/* Static content does not need to wait for the database. */}
      <Card>
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
          <p className="mt-1 text-sm text-slate-500">
            Jump to a workspace section
          </p>
        </CardHeader>

        <CardContent className="space-y-2 p-3 sm:p-4">
          {quickActions.map((action) => {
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

// This async server component performs the database/API requests.
async function DashboardMetrics() {
  let stats: Partial<
    Record<"products" | "suppliers" | "organizations", Stat>
  > = {};

  try {
    stats = await getDashboardStats();
  } catch (error) {
    console.error("Failed to load dashboard stats:", error);
  }

  const metrics = [
    {
      label: "Catalog products",
      ...(stats.products ?? EMPTY_STAT),
      icon: Package,
      tone: "bg-amber-50 text-amber-800",
    },
    {
      label: "Supplier partners",
      ...(stats.suppliers ?? EMPTY_STAT),
      icon: Truck,
      tone: "bg-teal-50 text-teal-700",
    },
    {
      label: "Organizations",
      ...(stats.organizations ?? EMPTY_STAT),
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
