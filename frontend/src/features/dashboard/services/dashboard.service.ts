
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { getOrganizations } from "@/features/organizations/services/organization.service";
import type { Product } from "@/types/product";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import type { ApiSuccessResponse } from "@/types/api";
import type { PlatformRole } from "@/types/common";

interface DashboardMetric {
  count: number | null;
  error: boolean;
}

export interface DashboardStats {
  products: DashboardMetric;
  /** Null when the role may not list suppliers. */
  suppliers: DashboardMetric | null;
  organizations: DashboardMetric;
}

function resolveMetric<T>(
  result: PromiseSettledResult<T>,
  getCount: (value: T) => number,
): DashboardMetric {
  if (result.status === "rejected") {
    return { count: null, error: true };
  }

  return {
    count: getCount(result.value),
    error: false,
  };
}

export async function getDashboardStats(
  role: PlatformRole
): Promise<DashboardStats> {
  const canListSuppliers = role !== "supplier";

  const [productsResult, suppliersResult, organizationsResult] =
    await Promise.allSettled([
      apiClient.get<Product[]>(API_ENDPOINTS.products.base),

      canListSuppliers
        ? apiClient.get<ApiSuccessResponse<{ total: number }>>(
            API_ENDPOINTS.suppliers.count,
          )
        : null,

      // Only administrators may list every organization.
      role === "admin" ? getOrganizations() : getMyOrganizations(),
    ]);

  return {
    products: resolveMetric(productsResult, (products) => products.length),

    suppliers: canListSuppliers
      ? resolveMetric(suppliersResult, (response) => response?.data.total ?? 0)
      : null,

    organizations: resolveMetric(
      organizationsResult,
      (organizations) => organizations.length,
    ),
  };
}
