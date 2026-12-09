import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ResourceId } from "@/types/common";
import type {
  CreateRfqPayload,
  Rfq,
  RfqCreateResponse,
  RfqDetailResponse,
  RfqListResponse,
  RfqInvitation,
  RfqActivity,
  Notification,
} from "@/types/rfq";

export interface RfqListResult {
  rfqs: Rfq[];
  pagination: RfqListResponse["pagination"];
}

export async function getOrganizationRfqs(
  organizationId: ResourceId,
  page = 1,
  limit = 10
): Promise<RfqListResult> {
  const response = await apiClient.get<RfqListResponse>(
    API_ENDPOINTS.rfqs.organizationList(organizationId, page, limit)
  );

  return {
    rfqs: response.data,
    pagination: response.pagination,
  };
}

export async function createOrganizationRfq(
  organizationId: ResourceId,
  payload: CreateRfqPayload
): Promise<Rfq> {
  const response = await apiClient.post<RfqCreateResponse>(
    API_ENDPOINTS.rfqs.create(organizationId),
    payload
  );
  return response.data;
}

export async function getRfqById(id: ResourceId): Promise<Rfq> {
  const response = await apiClient.get<RfqDetailResponse>(
    API_ENDPOINTS.rfqs.byId(id)
  );
  return response.data;
}

export async function editRfq(
  id: ResourceId,
  payload: CreateRfqPayload
): Promise<Rfq> {
  const response = await apiClient.patch<RfqCreateResponse>(
    API_ENDPOINTS.rfqs.edit(id),
    payload
  );
  return response.data;
}

export async function publishRfq(id: ResourceId): Promise<Rfq> {
  const response = await apiClient.post<RfqDetailResponse>(
    API_ENDPOINTS.rfqs.publish(id)
  );
  return response.data;
}

export async function closeRfq(id: ResourceId): Promise<Rfq> {
  const response = await apiClient.post<RfqDetailResponse>(
    API_ENDPOINTS.rfqs.close(id)
  );
  return response.data;
}

export async function cancelRfq(id: ResourceId): Promise<Rfq> {
  const response = await apiClient.post<RfqDetailResponse>(
    API_ENDPOINTS.rfqs.cancel(id)
  );
  return response.data;
}

export interface RfqDiscoveryResult {
  rfqs: Rfq[];
  pagination: RfqListResponse["pagination"];
}

export async function discoverSupplierRfqs(
  supplierOrganizationId: ResourceId,
  page = 1,
  limit = 10,
  search = "",
  location = ""
): Promise<RfqDiscoveryResult> {
  const response = await apiClient.get<RfqListResponse>(
    API_ENDPOINTS.rfqs.discovery(
      supplierOrganizationId,
      page,
      limit,
      search,
      location
    )
  );
  return {
    rfqs: response.data,
    pagination: response.pagination,
  };
}

export async function createRfqInvitation(
  rfqId: ResourceId,
  supplierOrganizationId: ResourceId
): Promise<RfqInvitation> {
  const response = await apiClient.post<{
    success: true;
    statusCode: number;
    message: string;
    data: RfqInvitation;
  }>(
    API_ENDPOINTS.rfqs.invitations(rfqId),
    { supplier_organization_id: supplierOrganizationId }
  );
  return response.data;
}

export async function getRfqInvitations(
  rfqId: ResourceId
): Promise<RfqInvitation[]> {
  const response = await apiClient.get<{
    success: true;
    statusCode: number;
    message: string;
    data: RfqInvitation[];
  }>(API_ENDPOINTS.rfqs.invitations(rfqId));
  return response.data;
}

export async function updateRfqInvitation(
  rfqId: ResourceId,
  invitationId: ResourceId,
  status: "accepted" | "declined"
): Promise<RfqInvitation> {
  const response = await apiClient.patch<{
    success: true;
    statusCode: number;
    message: string;
    data: RfqInvitation;
  }>(
    API_ENDPOINTS.rfqs.invitationById(rfqId, invitationId),
    { status }
  );
  return response.data;
}

export async function getRfqActivity(
  rfqId: ResourceId
): Promise<RfqActivity[]> {
  const response = await apiClient.get<{
    success: true;
    statusCode: number;
    message: string;
    data: RfqActivity[];
  }>(API_ENDPOINTS.rfqs.activity(rfqId));
  return response.data;
}

export async function getNotifications(): Promise<Notification[]> {
  const response = await apiClient.get<{
    success: true;
    statusCode: number;
    message: string;
    data: Notification[];
  }>(API_ENDPOINTS.notifications.base);
  return response.data;
}

export async function markNotificationRead(
  notificationId: ResourceId
): Promise<Notification> {
  const response = await apiClient.patch<{
    success: true;
    statusCode: number;
    message: string;
    data: Notification;
  }>(API_ENDPOINTS.notifications.markRead(notificationId));
  return response.data;
}
