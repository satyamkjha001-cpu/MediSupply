import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";

export interface SectionPlaceholderProps {
  title: string;
  description: string;
  sectionDescription: string;
}

export function SectionPlaceholder({
  title,
  description,
  sectionDescription,
}: SectionPlaceholderProps) {
  return (
    <div className="space-y-7">
      <PageHeader title={title} description={description} />
      <EmptyState
        title={`${title} workflows are not implemented yet`}
        description={sectionDescription}
        action={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Return to dashboard
          </Link>
        }
      />
    </div>
  );
}
