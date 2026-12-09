
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { getOrganizations } from "@/features/organizations/services/organization.service";
import type { Product } from "@/types/product";
import type { ApiSuccessResponse } from "@/types/api";

interface DashboardMetric {
  count: number | null;
  error: boolean;
}

interface DashboardStats {
  products: DashboardMetric;
  suppliers: DashboardMetric;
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

export async function getDashboardStats(): Promise<DashboardStats> {
  const [productsResult, suppliersResult, organizationsResult] =
    await Promise.allSettled([
      apiClient.get<Product[]>(API_ENDPOINTS.products.base),

      apiClient.get<ApiSuccessResponse<{ total: number }>>(
        API_ENDPOINTS.suppliers.count,
      ),

      getOrganizations(),
    ]);

  return {
    products: resolveMetric(productsResult, (products) => products.length),

    suppliers: resolveMetric(
      suppliersResult,
      (response) => response.data.total,
    ),

    organizations: resolveMetric(
      organizationsResult,
      (organizations) => organizations.length,
    ),
  };
}
