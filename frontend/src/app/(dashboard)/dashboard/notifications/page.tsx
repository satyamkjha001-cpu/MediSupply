"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/common/alert";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  NOTIFICATIONS_CHANGED,
  notificationLink,
} from "@/features/rfqs/notifications";
import {
  getNotifications,
  markNotificationRead,
} from "@/features/rfqs/services/rfq.service";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/rfq";

// Reading an invitation hides it from the quotations page, so it stays unread
// until the supplier answers it there.
const canMarkRead = (notification: Notification) =>
  !notification.read_at && notification.type !== "rfq.invitation";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [isMarking, setIsMarking] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      setNotifications(await getNotifications());
      setLoadError(null);
    } catch (failure) {
      setLoadError(
        failure instanceof Error ? failure.message : "Unable to load notifications."
      );
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadNotifications());
  }, [loadNotifications]);

  async function markRead(entries: Notification[]) {
    setIsMarking(true);
    setError(null);
    try {
      for (const entry of entries) {
        const updated = await markNotificationRead(entry.id);
        setNotifications((current) =>
          (current ?? []).map((item) => (item.id === updated.id ? updated : item))
        );
      }
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Unable to mark as read."
      );
    } finally {
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      setIsMarking(false);
    }
  }

  const unread = (notifications ?? []).filter(canMarkRead);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Notifications"
        description="Updates on your RFQs, quotations and orders."
        actions={
          unread.length > 0 && (
            <Button variant="outline" onClick={() => void markRead(unread)} isLoading={isMarking}>
              Mark all as read
            </Button>
          )
        }
      />
      {error && <Alert tone="error">{error}</Alert>}
      {loadError ? (
        <ErrorState
          title="Notifications unavailable"
          description={loadError}
          action={<Button variant="outline" onClick={() => void loadNotifications()}>Retry</Button>}
        />
      ) : !notifications ? (
        <LoadingState label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="Invitations, quotations and decisions will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {notifications.map((notification) => {
              const link = notificationLink(notification);
              const isUnread = !notification.read_at;
              return (
                <li
                  key={notification.id}
                  className={cn(
                    "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
                    isUnread && "bg-teal-50/50"
                  )}
                >
                  <div>
                    <p className={cn("text-sm text-slate-900", isUnread && "font-semibold")}>
                      {isUnread && <span className="sr-only">Unread: </span>}
                      {notification.message}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(notification.created_at).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    {link && (
                      <Link
                        href={link.href}
                        onClick={() => {
                          if (canMarkRead(notification)) void markRead([notification]);
                        }}
                        className="mt-2 inline-block text-sm font-medium text-teal-700 hover:underline"
                      >
                        {link.label}
                      </Link>
                    )}
                  </div>
                  {canMarkRead(notification) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void markRead([notification])}
                      disabled={isMarking}
                    >
                      Mark read
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
