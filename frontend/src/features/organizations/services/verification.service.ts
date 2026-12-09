import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiCollectionResponse, ApiSuccessResponse } from "@/types/api";
import type {
  CreateOrganizationPayload,
  Organization,
  OrganizationMembership,
  OrganizationVerificationRole,
  PendingVerification,
  VerificationDetails,
  VerificationDocument,
} from "@/types/organization";
import type { ResourceId } from "@/types/common";

export async function getMyOrganizations(): Promise<OrganizationMembership[]> {
  const response = await apiClient.get<
    ApiCollectionResponse<OrganizationMembership>
  >(API_ENDPOINTS.organizations.mine);
  return response.data;
}

export async function createBuyerOrganization(
  payload: CreateOrganizationPayload
): Promise<Organization> {
  return apiClient.post<Organization>(
    API_ENDPOINTS.organizations.base,
    payload
  );
}

export async function registerSupplierOrganization(
  payload: CreateOrganizationPayload | { organization_id: ResourceId }
): Promise<Organization> {
  const response = await apiClient.post<ApiSuccessResponse<Organization>>(
    API_ENDPOINTS.suppliers.base,
    payload
  );
  return response.data;
}

export async function attachBuyerOrganization(
  organizationId: ResourceId
): Promise<void> {
  await apiClient.post<ApiSuccessResponse<unknown>>(
    API_ENDPOINTS.organizations.buyerVerification(organizationId)
  );
}

export async function getPendingVerifications(): Promise<PendingVerification[]> {
  const response = await apiClient.get<
    ApiCollectionResponse<PendingVerification>
  >(API_ENDPOINTS.organizations.pendingVerifications);
  return response.data;
}

export async function getVerificationDetails(
  organizationId: ResourceId,
  role: OrganizationVerificationRole
): Promise<VerificationDetails> {
  const response = await apiClient.get<ApiSuccessResponse<VerificationDetails>>(
    API_ENDPOINTS.organizations.verification(organizationId, role)
  );
  return response.data;
}

export async function getVerificationDocuments(
  organizationId: ResourceId,
  role: OrganizationVerificationRole
): Promise<VerificationDocument[]> {
  const response = await apiClient.get<
    ApiCollectionResponse<VerificationDocument>
  >(API_ENDPOINTS.organizations.verificationDocuments(organizationId, role));
  return response.data;
}

export async function uploadVerificationDocument(
  organizationId: ResourceId,
  role: OrganizationVerificationRole,
  file: File
): Promise<VerificationDocument> {
  const body = new FormData();
  body.append("document", file);

  const response = await apiClient.post<ApiSuccessResponse<VerificationDocument>>(
    API_ENDPOINTS.organizations.verificationDocuments(organizationId, role),
    body
  );
  return response.data;
}

export async function reviewVerification(
  organizationId: ResourceId,
  role: OrganizationVerificationRole,
  decision: "approved" | "rejected",
  reason?: string
): Promise<void> {
  await apiClient.patch<ApiSuccessResponse<unknown>>(
    API_ENDPOINTS.organizations.verification(organizationId, role),
    decision === "rejected" ? { decision, reason } : { decision }
  );
}

export function getVerificationDocumentHref(
  organizationId: ResourceId,
  role: OrganizationVerificationRole,
  documentId: ResourceId
): string {
  return `/api${API_ENDPOINTS.organizations.verificationDocumentDownload(
    organizationId,
    role,
    documentId
  )}`;
}
