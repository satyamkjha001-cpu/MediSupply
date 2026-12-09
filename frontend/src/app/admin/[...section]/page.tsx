
import { notFound } from "next/navigation";
import { SectionPlaceholder } from "@/components/common/section-placeholder";

export const instant = false;

const administrationSections: Record<
  string,
  { title: string; description: string }
> = {
  users: {
    title: "Users",
    description: "View platform user accounts.",
  },
  "audit-logs": {
    title: "Audit logs",
    description: "Review important platform activity.",
  },
  integrations: {
    title: "Integrations",
    description: "Manage external service integrations.",
  },
};

export function generateStaticParams() {
  return Object.keys(administrationSections).map((section) => ({
    section: [section],
  }));
}

export default async function AdministrationSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  const sectionPath = section.join("/");

  // Temporary organization details route.
  // The actual details page will be implemented separately.
  if (
    section.length === 2 &&
    section[0] === "organizations" &&
    /^\d+$/.test(section[1])
  ) {
    return (
      <SectionPlaceholder
        title="Organization Details"
        description={`Viewing organization ID: ${section[1]}`}
        sectionDescription="Organization details, verification records, documents and administrative actions will be implemented here."
      />
    );
  }

  const page = Object.hasOwn(administrationSections, sectionPath)
    ? administrationSections[sectionPath]
    : undefined;

  if (!page) {
    notFound();
  }

  return (
    <SectionPlaceholder
      title={page.title}
      description={page.description}
      sectionDescription="This administration section is currently a placeholder. Administrative workflows, live records and authorization are not yet implemented."
    />
  );
}
