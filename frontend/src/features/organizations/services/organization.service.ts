import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { Organization } from "@/types/organization";

export async function getOrganizations(): Promise<Organization[]> {
  return apiClient.get<Organization[]>(
    API_ENDPOINTS.organizations.base
  );
}
