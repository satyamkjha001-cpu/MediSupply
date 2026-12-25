import QuotationsPage from "@/features/quotations/components/quotations-page";

// Allow this route to wait for authenticated runtime API data.
export const instant = false;

export default function QuotationsRoute() {
  return <QuotationsPage />;
}
