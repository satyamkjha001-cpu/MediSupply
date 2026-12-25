"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/common/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { errorMessage, formatDay } from "@/features/quotations/quotation-utils";
import {
  getNotifications,
  markNotificationRead,
  updateRfqInvitation,
} from "@/features/rfqs/services/rfq.service";
import type { Notification } from "@/types/rfq";

interface Invitation {
  notificationId: string;
  invitationId: string;
  rfqId: string;
  createdAt: string;
}

// Unread invitation notifications are the pending invitations. Payloads are
// free-form JSON, so every value is checked before it is used.
function toInvitation(
  { id, type, payload, read_at, created_at }: Notification,
  organizationId: string
): Invitation[] {
  if (type !== "rfq.invitation" || read_at !== null) return [];
  const { rfqId, invitationId, supplierOrganizationId } = payload ?? {};
  if (
    typeof rfqId !== "string" ||
    typeof invitationId !== "string" ||
    supplierOrganizationId !== organizationId
  ) {
    return [];
  }
  return [{ notificationId: id, invitationId, rfqId, createdAt: created_at }];
}

/** Pending invitations to private RFQs. Shows nothing when there are none. */
export function SupplierInvitations({
  organizationId,
  onOpenRfq,
}: {
  organizationId: string;
  onOpenRfq: (rfqId: string) => void;
}) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getNotifications()
      .then((notifications) => {
        if (!active) return;
        setInvitations(
          notifications.flatMap((entry) => toInvitation(entry, organizationId))
        );
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError, "Unable to load invitations."));
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  async function respond(invitation: Invitation, status: "accepted" | "declined") {
    setIsActing(true);
    setError(null);
    try {
      await updateRfqInvitation(invitation.rfqId, invitation.invitationId, status);
      await markNotificationRead(invitation.notificationId).catch(() => undefined);
      setInvitations((current) =>
        current.filter((entry) => entry.invitationId !== invitation.invitationId)
      );
      if (status === "accepted") onOpenRfq(invitation.rfqId);
    } catch (actionError) {
      setError(errorMessage(actionError, "Unable to answer the invitation."));
    } finally {
      setIsActing(false);
    }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (invitations.length === 0) return null;

  return (
    <Card className="overflow-hidden border-teal-200">
      <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900 sm:px-5">
        You are invited to quote
      </h2>
      <ul className="divide-y divide-slate-100">
        {invitations.map((invitation) => (
          <li
            key={invitation.invitationId}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <p className="text-sm text-slate-700">
              <span className="font-medium text-slate-900">Private RFQ {invitation.rfqId}</span>
              <span className="block text-xs text-slate-500">
                Received {formatDay(invitation.createdAt)}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void respond(invitation, "accepted")} disabled={isActing}>
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => onOpenRfq(invitation.rfqId)}>
                View RFQ
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void respond(invitation, "declined")} disabled={isActing}>
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
