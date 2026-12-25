import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiSuccessResponse } from "@/types/api";
import type { ResourceId } from "@/types/common";
import type {
  CreateQuotationPayload,
  QuotationAcceptance,
  QuotationComparison,
  QuotationCreated,
  QuotationDecision,
  QuotationDetail,
  QuotationVersion,
  RevisionPayload,
  RfqQuotationSummary,
} from "@/types/quotation";

export async function createQuotation(
  rfqId: ResourceId,
  payload: CreateQuotationPayload
): Promise<QuotationDetail> {
  const response = await apiClient.post<ApiSuccessResponse<QuotationCreated>>(
    API_ENDPOINTS.quotations.create(rfqId),
    payload
  );
  return getQuotation(response.data.id);
}

export async function getSupplierQuotationForRfq(
  rfqId: ResourceId,
  supplierOrganizationId: ResourceId
): Promise<QuotationDetail | null> {
  const response = await apiClient.get<ApiSuccessResponse<QuotationDetail | null>>(
    API_ENDPOINTS.quotations.mineByRfq(rfqId, supplierOrganizationId)
  );
  return response.data;
}

export async function getQuotation(id: ResourceId): Promise<QuotationDetail> {
  const response = await apiClient.get<ApiSuccessResponse<QuotationDetail>>(
    API_ENDPOINTS.quotations.byId(id)
  );
  return response.data;
}

export async function getQuotationVersions(
  id: ResourceId
): Promise<QuotationVersion[]> {
  const response = await apiClient.get<ApiSuccessResponse<QuotationVersion[]>>(
    API_ENDPOINTS.quotations.versions(id)
  );
  return response.data;
}

export async function patchQuotationVersion(
  id: ResourceId,
  versionId: ResourceId,
  payload: RevisionPayload
): Promise<QuotationVersion> {
  const response = await apiClient.patch<ApiSuccessResponse<QuotationVersion>>(
    API_ENDPOINTS.quotations.versionById(id, versionId),
    payload
  );
  return response.data;
}

export async function createQuotationRevision(
  id: ResourceId,
  payload: RevisionPayload
): Promise<QuotationVersion> {
  const response = await apiClient.post<ApiSuccessResponse<QuotationVersion>>(
    API_ENDPOINTS.quotations.versions(id),
    payload
  );
  return response.data;
}

export async function submitQuotationVersion(
  id: ResourceId,
  versionId: ResourceId
): Promise<QuotationVersion> {
  const response = await apiClient.post<ApiSuccessResponse<QuotationVersion>>(
    API_ENDPOINTS.quotations.submit(id, versionId)
  );
  return response.data;
}

export async function withdrawQuotationVersion(
  id: ResourceId,
  versionId: ResourceId
): Promise<QuotationVersion> {
  const response = await apiClient.post<ApiSuccessResponse<QuotationVersion>>(
    API_ENDPOINTS.quotations.withdraw(id, versionId)
  );
  return response.data;
}

export async function listRfqQuotations(
  rfqId: ResourceId
): Promise<RfqQuotationSummary[]> {
  const response = await apiClient.get<ApiSuccessResponse<RfqQuotationSummary[]>>(
    API_ENDPOINTS.quotations.listByRfq(rfqId)
  );
  return response.data;
}

export async function compareRfqQuotations(
  rfqId: ResourceId
): Promise<QuotationComparison[]> {
  const response = await apiClient.get<ApiSuccessResponse<QuotationComparison[]>>(
    API_ENDPOINTS.quotations.compareByRfq(rfqId)
  );
  return response.data;
}

export async function getRfqQuotationDecisions(
  rfqId: ResourceId
): Promise<QuotationDecision[]> {
  const response = await apiClient.get<ApiSuccessResponse<QuotationDecision[]>>(
    API_ENDPOINTS.quotations.decisionsByRfq(rfqId)
  );
  return response.data;
}

export async function acceptQuotation(
  rfqId: ResourceId,
  quotationId: ResourceId,
  quotationVersionId: ResourceId,
  reason?: string
): Promise<QuotationAcceptance> {
  const response = await apiClient.post<ApiSuccessResponse<QuotationAcceptance>>(
    API_ENDPOINTS.quotations.accept(rfqId, quotationId),
    { quotation_version_id: quotationVersionId, reason }
  );
  return response.data;
}

export async function rejectQuotation(
  rfqId: ResourceId,
  quotationId: ResourceId,
  quotationVersionId: ResourceId,
  reason?: string
): Promise<unknown> {
  const response = await apiClient.post<ApiSuccessResponse<unknown>>(
    API_ENDPOINTS.quotations.reject(rfqId, quotationId),
    { quotation_version_id: quotationVersionId, reason }
  );
  return response.data;
}
