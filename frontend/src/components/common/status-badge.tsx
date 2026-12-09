import { Badge, type BadgeVariant } from "@/components/ui/badge";

const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  approved: "success",
  active: "success",
  signed: "success",
  awarded: "success",
  accepted: "success",
  available: "success",
  open: "info",
  pending: "warning",
  "under review": "warning",
  draft: "neutral",
  published: "info",
  submitted: "info",
  revised: "teal",
  rejected: "danger",
  suspended: "danger",
  revoked: "danger",
  expired: "danger",
  withdrawn: "neutral",
  closed: "neutral",
  cancelled: "danger",
  inactive: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  const variant = STATUS_VARIANTS[key] ?? "neutral";
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}
