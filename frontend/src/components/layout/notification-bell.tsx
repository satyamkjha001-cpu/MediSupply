"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { NOTIFICATIONS_CHANGED } from "@/features/rfqs/notifications";
import { getNotifications } from "@/features/rfqs/services/rfq.service";

/** Link to the notifications page with the number of unread ones. */
export function NotificationBell() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  // Checked on every page change; there is no live connection to the server.
  useEffect(() => {
    let active = true;
    const refresh = () =>
      getNotifications()
        .then((notifications) => {
          if (active) {
            setUnread(notifications.filter((entry) => !entry.read_at).length);
          }
        })
        // The count is a convenience, so a failure is not worth an error message.
        .catch(() => undefined);
    void refresh();
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [pathname]);

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
    >
      <Bell aria-hidden="true" className="h-5 w-5" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
