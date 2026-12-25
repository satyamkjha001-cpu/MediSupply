import PurchaseOrderDetails from "@/features/purchase-orders/components/purchase-order-details";

// Allow this route to wait for authenticated runtime API data.
export const instant = false;

export default function OrderRoute() {
  return <PurchaseOrderDetails />;
}
