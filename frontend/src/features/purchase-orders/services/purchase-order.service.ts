import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiSuccessResponse } from "@/types/api";
import type { ResourceId } from "@/types/common";
import type {
  PurchaseOrder,
  PurchaseOrderDetail,
  PurchaseOrderList,
} from "@/types/purchase-order";

export async function getPurchaseOrders(
  page = 1,
  limit = 10
): Promise<PurchaseOrderList> {
  const response = await apiClient.get<
    ApiSuccessResponse<PurchaseOrder[]> &
      Pick<PurchaseOrderList, "pagination">
  >(API_ENDPOINTS.purchaseOrders.list(page, limit));
  return { orders: response.data, pagination: response.pagination };
}

export async function getPurchaseOrder(
  id: ResourceId
): Promise<PurchaseOrderDetail> {
  const response = await apiClient.get<ApiSuccessResponse<PurchaseOrderDetail>>(
    API_ENDPOINTS.purchaseOrders.byId(id)
  );
  return response.data;
}
