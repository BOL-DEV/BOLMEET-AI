"use client";

import * as React from "react";
import { Bell, Check, AlertCircle, Sparkles, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string; // "INFO" | "SUCCESS" | "WARNING" | "AI_STATUS"
  read: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const fetchNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (err) {
      console.error("[NotificationBell] Fetch error:", err);
    }
  }, []);

  React.useEffect(() => {
    fetchNotifications();
    // Poll every 30 seconds for live updates
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: unreadIds }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch (err) {
      console.error("[NotificationBell] Mark read error:", err);
    }
  };

  return (
    <div className="relative font-sans text-left" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl border border-zinc-800 bg-zinc-950/40 text-zinc-400 hover:text-zinc-200 transition-all focus:outline-none hover:bg-zinc-900/60"
        title="View Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white ring-2 ring-zinc-950">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 z-50 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-100">
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-900 bg-zinc-900/20">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-semibold text-zinc-200">Alerts & AI Status Updates</span>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-3xs font-medium text-emerald-500 hover:text-emerald-400 transition-colors uppercase tracking-wider"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-zinc-900/60">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center space-y-2">
                <Inbox className="w-8 h-8 text-zinc-700" />
                <p className="text-xs text-zinc-500 font-medium">Your notification center is clear</p>
                <p className="text-3xs text-zinc-600">AI job summaries and workspace alerts show up here.</p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "p-4 transition-colors relative flex items-start gap-3",
                    item.read ? "bg-transparent hover:bg-zinc-900/10" : "bg-emerald-950/5 hover:bg-emerald-950/10"
                  )}
                >
                  <div className="shrink-0 mt-0.5">
                    {item.type === "SUCCESS" ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : item.type === "WARNING" ? (
                      <AlertCircle className="w-4 h-4 text-rose-500" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-zinc-200 truncate">{item.title}</p>
                      <span className="text-3xs text-zinc-600 shrink-0">
                        {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-2xs text-zinc-400 leading-relaxed font-medium">{item.message}</p>
                  </div>
                  {!item.read && (
                    <div className="absolute top-4 right-4 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
