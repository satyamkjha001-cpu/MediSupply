import { getOrganizations } from "@/features/organizations/services/organization.service";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import { getPurchaseOrders } from "@/features/purchase-orders/services/purchase-order.service";
import { approvedOrganizations } from "@/features/quotations/quotation-utils";
import {
  discoverSupplierRfqs,
  getOrganizationRfqs,
} from "@/features/rfqs/services/rfq.service";
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiSuccessResponse } from "@/types/api";
import type { OrganizationMembership } from "@/types/organization";
import type { Product } from "@/types/product";
import type { PurchaseOrder } from "@/types/purchase-order";
import type { Rfq } from "@/types/rfq";

const RECENT = 5;

export interface WorkspaceSummary {
  organizations: OrganizationMembership[];
  rfqs: Rfq[];
  rfqTotal: number;
  orders: PurchaseOrder[];
  orderTotal: number;
}

/** What a buyer or supplier needs to pick up their work. */
export async function getWorkspaceSummary(
  role: "buyer" | "supplier"
): Promise<WorkspaceSummary> {
  const [organizations, orders] = await Promise.all([
    getMyOrganizations(),
    getPurchaseOrders(1, RECENT),
  ]);

  // Suppliers see what their first approved organization may quote on. Buyers
  // see the RFQs of every organization they manage.
  const requests =
    role === "supplier"
      ? approvedOrganizations(organizations, "supplier")
          .slice(0, 1)
          .map((organization) => discoverSupplierRfqs(organization.id, 1, RECENT))
      : organizations
          .filter((organization) => organization.membership_role !== "member")
          .map((organization) => getOrganizationRfqs(organization.id, 1, RECENT));
  const results = await Promise.all(requests);

  return {
    organizations,
    rfqs: results
      .flatMap((result) => result.rfqs)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, RECENT),
    rfqTotal: results.reduce((sum, result) => sum + result.pagination.total, 0),
    orders: orders.orders,
    orderTotal: orders.pagination.total,
  };
}

export interface PlatformSummary {
  products: number;
  suppliers: number;
  organizations: number;
}

/** Platform totals. Only administrators may list every organization. */
export async function getPlatformSummary(): Promise<PlatformSummary> {
  const [products, suppliers, organizations] = await Promise.all([
    apiClient.get<Product[]>(API_ENDPOINTS.products.base),
    apiClient.get<ApiSuccessResponse<{ total: number }>>(
      API_ENDPOINTS.suppliers.count
    ),
    getOrganizations(),
  ]);
  return {
    products: products.length,
    suppliers: suppliers.data.total,
    organizations: organizations.length,
  };
}
