"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  FilterX,
  RefreshCw,
} from "lucide-react";

import { getOrganizations } from "@/features/organizations/services/organization.service";
import OrganizationMetrics from "@/features/organizations/components/organization-metrics";
import OrganizationTable from "@/features/organizations/components/organization-table";
import type { Organization } from "@/types/organization";

// Number of organizations shown per page.
const PAGE_SIZE = 5;

/**
 * Normalizes the API response into an array of organizations.
 * Supports both a bare array (`[...]`) and a wrapped response
 * (`{ data: [...] }`). Throws if neither shape is found.
 */
function normalizeOrganizations(response: unknown): Organization[] {
  if (Array.isArray(response)) {
    return response as Organization[];
  }

  if (
    response &&
    typeof response === "object" &&
    Array.isArray((response as { data?: unknown }).data)
  ) {
    return (response as { data: Organization[] }).data;
  }

  throw new Error("The API returned an unexpected response format.");
}

export default function OrganizationsPage() {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Incrementing this value re-runs the fetch effect (used by Refresh / Retry).
  const [reloadKey, setReloadKey] = useState(0);

  const reload = () => setReloadKey((previous) => previous + 1);

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------
  useEffect(() => {
    // Guards against updating state after unmount or after a newer request.
    let cancelled = false;

    async function fetchOrganizations() {
      try {
        setLoading(true);
        setError(null);

        const response = await getOrganizations();
        const data = normalizeOrganizations(response);

        if (!cancelled) {
          setOrganizations(data);
          setPage(1);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load organizations."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchOrganizations();

    // Cleanup: ignore the result of any in-flight request.
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // ---------------------------------------------------------------------------
  // Derived data
  // ---------------------------------------------------------------------------

  // Client-side search across name, email, phone and address.
  const filteredOrganizations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return organizations;
    }

    return organizations.filter((organization) =>
      [
        organization.name,
        organization.email,
        organization.phone,
        organization.address,
      ].some((field) => (field ?? "").toLowerCase().includes(query))
    );
  }, [organizations, search]);

  // Pagination calculations.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrganizations.length / PAGE_SIZE)
  );

  // Clamp the page so it never exceeds the available pages.
  const currentPage = Math.min(page, totalPages);

  const paginatedOrganizations = filteredOrganizations.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const hasResults = filteredOrganizations.length > 0;
  const hasActiveFilters = search.trim() !== "";

  // Range label, e.g. "Showing 6 to 10 of 12 organizations".
  const showingFrom = hasResults ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const showingTo = Math.min(
    currentPage * PAGE_SIZE,
    filteredOrganizations.length
  );

  // Show the full-page loader only on the first load. During a refresh the
  // existing rows stay visible, so the table does not flash empty.
  const isInitialLoading = loading && organizations.length === 0;

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  const resetFilters = () => {
    setSearch("");
    setPage(1);
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          {/* Breadcrumb */}
          <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
            <span>Administration</span>
            <span>/</span>
            <span className="font-medium text-gray-700">Organizations</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Organization Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            View and manage registered organizations.
          </p>
        </div>

        {/* Manual refresh */}
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Organization metrics (only after a successful load) */}
      {!loading && !error && (
        <OrganizationMetrics totalOrganizations={organizations.length} />
      )}

      {/* Organization listing */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {/* Search header */}
        <div className="border-b border-gray-100 p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">All Organizations</h2>
              <p className="mt-1 text-xs text-gray-500">
                Search and review organization records.
              </p>
            </div>

            {/* Result count (placeholder while loading to avoid "0 results") */}
            <span className="text-xs text-gray-500">
              {loading ? "Loading..." : `${filteredOrganizations.length} results`}
            </span>
          </div>

          {/* Search input */}
          <div className="relative mt-5">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1); // Always go back to the first page on a new search.
              }}
              placeholder="Search by organization, email, phone or address..."
              aria-label="Search organizations"
              className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {/* Clear search (only when a search is active) */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
            >
              <FilterX className="h-4 w-4" />
              Clear search
            </button>
          )}
        </div>

        {/* Loading state (first load only) */}
        {isInitialLoading && !error && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-center gap-3 p-12 text-sm text-gray-500"
          >
            <RefreshCw className="h-5 w-5 animate-spin" />
            Loading organizations...
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div role="alert" className="p-10 text-center">
            <p className="font-semibold text-red-600">
              Unable to load organizations
            </p>

            <p className="mt-2 text-sm text-gray-500">{error}</p>

            <button
              type="button"
              onClick={reload}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        )}

        {/* Success state (also shown during a refresh, with the old rows) */}
        {!isInitialLoading && !error && (
          <>
            <OrganizationTable
              organizations={paginatedOrganizations}
              hasActiveFilters={hasActiveFilters}
              onClearSearch={resetFilters}
            />

            {/* Pagination (hidden when there is nothing to paginate) */}
            {hasResults && (
              <div className="flex flex-col justify-between gap-4 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center">
                <p className="text-xs text-gray-500">
                  Showing {showingFrom} to {showingTo} of{" "}
                  {filteredOrganizations.length} organizations
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setPage(Math.max(1, currentPage - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>

                  <span className="px-2 text-xs font-medium text-gray-600">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() =>
                      setPage(Math.min(totalPages, currentPage + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}