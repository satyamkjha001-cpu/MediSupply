
import { Building2, Search } from "lucide-react";
import type { Organization } from "@/types/organization";

interface OrganizationTableProps {
  organizations: Organization[];
  hasActiveFilters: boolean;
  onClearSearch: () => void;
}

export default function OrganizationTable({
  organizations,
  hasActiveFilters,
  onClearSearch,
}: OrganizationTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-5 py-4 font-semibold">Organization</th>
            <th className="px-5 py-4 font-semibold">Phone</th>
            <th className="px-5 py-4 font-semibold">Address</th>
            <th className="px-5 py-4 font-semibold">Organization ID</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {organizations.map((organization) => (
            <tr
              key={organization.id}
              className="transition-colors hover:bg-gray-50/80"
            >
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Building2 className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="font-semibold text-gray-900">
                      {organization.name ?? "Unnamed organization"}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {organization.email ?? "No email"}
                    </p>
                  </div>
                </div>
              </td>

              <td className="px-5 py-4 text-sm text-gray-600">
                {organization.phone ?? "Not provided"}
              </td>

              <td className="px-5 py-4 text-sm text-gray-600">
                {organization.address ?? "Not provided"}
              </td>

              <td className="px-5 py-4 font-mono text-xs text-gray-500">
                {organization.id}
              </td>
            </tr>
          ))}

          {organizations.length === 0 && (
            <tr>
              <td colSpan={4} className="px-5 py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                  <Search className="h-5 w-5 text-gray-400" />
                </div>

                <p className="mt-4 font-semibold text-gray-900">
                  No organizations found
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  {hasActiveFilters
                    ? "Try changing your search."
                    : "No organizations have been registered yet."}
                </p>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="mt-4 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Clear search
                  </button>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
