import { Building2 } from "lucide-react";

interface OrganizationMetricsProps {
  totalOrganizations: number;
}

export default function OrganizationMetrics({totalOrganizations,}: OrganizationMetricsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">
              Total Organizations
            </p>

            <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
              {totalOrganizations}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Records fetched from PostgreSQL
            </p>
          </div>

          <div className="rounded-lg bg-indigo-50 p-3">
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>
        </div>
      </div>
    </div>
  );
}
