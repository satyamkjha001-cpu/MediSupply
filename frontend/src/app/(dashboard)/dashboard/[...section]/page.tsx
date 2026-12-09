
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SectionPlaceholder } from "@/components/common/section-placeholder";

// Dashboard sections supported by this catch-all route.
const dashboardSections = {
  organizations: {
    title: "Organizations",
    description: "Manage registered organizations.",
  },
  products: {
    title: "Products",
    description: "Manage the product catalog.",
  },
  suppliers: {
    title: "Suppliers",
    description: "Manage supplier records.",
  },
  buyers: {
    title: "Buyers",
    description: "Manage buyer records.",
  },
  quotations: {
    title: "Quotations",
    description: "Manage supplier quotations.",
  },
} as const;

// The page shell renders immediately.
// Suspense handles the asynchronous route parameters.
export default function DashboardSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  return (
    <Suspense fallback={<p>Loading page...</p>}>
      <DashboardSectionContent params={params} />
    </Suspense>
  );
}

// Resolve the URL parameters inside Suspense.
async function DashboardSectionContent({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  const sectionPath = section.join("/");

  // Find the requested dashboard section.
  const page = Object.hasOwn(dashboardSections, sectionPath)
    ? dashboardSections[sectionPath as keyof typeof dashboardSections]
    : undefined;

  // Show Next.js 404 page for unsupported sections.
  if (!page) {
    notFound();
  }

  return (
    <SectionPlaceholder
      title={page.title}
      description={page.description}
      sectionDescription="This page is currently a placeholder. Its business workflow and live database records have not been implemented."
    />
  );
}
