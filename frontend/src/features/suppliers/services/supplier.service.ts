import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiCollectionResponse } from "@/types/api";
import type { Supplier } from "@/types/supplier";

export async function getSuppliers(): Promise<Supplier[]> {
  const response = await apiClient.get<ApiCollectionResponse<Supplier>>(
    API_ENDPOINTS.suppliers.base
  );
  return response.data;
}
