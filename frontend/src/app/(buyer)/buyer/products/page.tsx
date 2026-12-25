import { redirect } from "next/navigation";

// The catalog moved into the signed-in workspace; keep old links working.
export default function BuyerProductsPage() {
  redirect("/dashboard/products");
}
