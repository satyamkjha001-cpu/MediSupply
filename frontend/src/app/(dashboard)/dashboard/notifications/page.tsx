"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingState } from "@/components/common/loading-state";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { getNotifications, markNotificationRead } from "@/features/rfqs/services/rfq.service";
import type { Notification } from "@/types/rfq";

// Suppliers can open the quotation that a decision is about.
function quotationHref(notification: Notification): string | null {
  const rfqId = notification.payload?.rfqId;
  const isDecision = ["quotation.accepted", "quotation.rejected"].includes(
    notification.type
  );
  return isDecision && typeof rfqId === "string"
    ? `/dashboard/quotations?rfqId=${encodeURIComponent(rfqId)}`
    : null;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMarking, setIsMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setNotifications(await getNotifications());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load notifications.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadNotifications());
  }, [loadNotifications]);

  async function markRead(id: string) {
    if (isMarking) return;
    setIsMarking(true);
    try {
      const updated = await markNotificationRead(id);
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === updated.id ? updated : notification
        )
      );
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "Unable to mark notification as read.");
    } finally {
      setIsMarking(false);
    }
  }

  if (isLoading) return <LoadingState label="Loading notifications..." />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Notifications" />
      {error && (
        <ErrorState title="Notifications unavailable" description={error} action={<Button type="button" variant="outline" onClick={() => void loadNotifications()}>Retry</Button>} />
      )}
      <Card className="overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-5"><EmptyState title="No notifications" description="New RFQ invitations and activity will appear here." /></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notification) => {
              const href = quotationHref(notification);
              return (
              <div key={notification.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="text-sm font-medium text-slate-900">{notification.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{new Date(notification.created_at).toLocaleString()}</p>
                  {href && (
                    <Link href={href} className="mt-1 inline-block text-sm font-medium text-teal-700 hover:underline">
                      View quotation
                    </Link>
                  )}
                </div>
                {!notification.read_at ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => void markRead(notification.id)} isLoading={isMarking}>
                    Mark read
                  </Button>
                ) : (
                  <span className="text-xs text-slate-500">Read</span>
                )}
              </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
