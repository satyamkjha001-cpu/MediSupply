
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { getOrganizations } from "@/features/organizations/services/organization.service";

import type { Supplier } from "@/types/supplier";
import type { ApiCollectionResponse } from "@/types/api";

export interface AdminDashboardData {
  organizationCount: number | null;
  suppliers: Supplier[] | null;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const [organizationsResult, suppliersResult] = await Promise.allSettled([
    getOrganizations(),

    apiClient.get<ApiCollectionResponse<Supplier>>(
      API_ENDPOINTS.suppliers.base,
    ),
  ]);

  return {
    organizationCount:
      organizationsResult.status === "fulfilled"
        ? organizationsResult.value.length
        : null,

    suppliers:
      suppliersResult.status === "fulfilled"
        ? suppliersResult.value.data
        : null,
  };
}
