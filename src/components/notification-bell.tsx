"use client";

import { Bell } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { NotificationItemDto } from "@/lib/db/notifications";

const POLL_INTERVAL_MS = 25000;

export function NotificationBell(): React.JSX.Element {
  const [items, setItems] = useState<NotificationItemDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok: boolean;
        data?: { items: NotificationItemDto[]; unreadCount: number };
      };
      if (json.ok && json.data) {
        setItems(json.data.items);
        setUnreadCount(json.data.unreadCount);
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const timer = setInterval(() => {
      void loadNotifications();
    }, POLL_INTERVAL_MS);
    const onVisibility = (): void => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadNotifications]);

  async function handleMarkAllRead(): Promise<void> {
    await fetch("/api/notifications", { method: "PATCH" });
    setUnreadCount(0);
    setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
      >
        <Bell className="h-4 w-4" strokeWidth={1.75} />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs font-semibold uppercase">Notifications</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="text-xs text-[var(--accent-primary)] hover:underline"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">No notifications yet</p>
          ) : (
            <ul className="max-h-60 space-y-2 overflow-y-auto text-xs">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-lg p-2 ${
                    item.readAt ? "text-[var(--text-muted)]" : "bg-[var(--bg-elevated)] font-medium"
                  }`}
                >
                  {item.type.replace("trade.", "Trade: ").replace("_", " ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
