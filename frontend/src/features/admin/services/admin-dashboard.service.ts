import { getOrganizations } from "@/features/organizations/services/organization.service";
import { getPendingVerifications } from "@/features/organizations/services/verification.service";
import { getSuppliers } from "@/features/suppliers/services/supplier.service";
import type { PendingVerification } from "@/types/organization";

/** Each value is null when its request failed. */
export interface AdminDashboardData {
  organizationCount: number | null;
  approvedSupplierCount: number | null;
  pendingVerifications: PendingVerification[] | null;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const [organizations, suppliers, pending] = await Promise.allSettled([
    getOrganizations(),
    getSuppliers(),
    getPendingVerifications(),
  ]);

  return {
    organizationCount:
      organizations.status === "fulfilled" ? organizations.value.length : null,
    approvedSupplierCount:
      suppliers.status === "fulfilled" ? suppliers.value.length : null,
    pendingVerifications:
      pending.status === "fulfilled" ? pending.value : null,
  };
}
