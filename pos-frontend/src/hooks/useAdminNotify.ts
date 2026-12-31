import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNotifications } from "../context/NotificationContext";
import { enqueueSnackbar } from "notistack";
import type { ReminderItem } from "./useReminders";
import { apiBaseURL } from "../https/axiosWrapper";
import { QK } from "../constants/queryKeys";

// ── Notification sound ────────────────────────────────────────────────────────
// Drop the file at public/new-order.mp3 to enable audio alerts.
// Browsers require a prior user gesture before audio can auto-play; Electron
// has no such restriction. Failures are silently swallowed.
let cachedAudio: HTMLAudioElement | null = null;
function playNewOrderSound() {
  try {
    if (!cachedAudio) cachedAudio = new Audio("/new-order.mp3");
    cachedAudio.currentTime = 0;
    cachedAudio.play().catch(() => {/* autoplay blocked — ignore */});
  } catch { /* ignore */ }
}

/**
 * Opens an SSE connection to /api/admin/notify/stream.
 * On every event: refetches orders + adds a notification for card highlight.
 * Mount once at the app layout level (e.g. inside the auth-protected routes).
 */
export function useAdminNotify(enabled = true, onReminders?: (r: ReminderItem[]) => void) {
  const queryClient = useQueryClient();
  const { addNotification } = useNotifications();

  useEffect(() => {
    if (!enabled) return;
    const es = new EventSource(`${apiBaseURL}/api/admin/notify/stream`, { withCredentials: true });

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);

        if (data.type === "reminders") {
          if (onReminders && Array.isArray(data.reminders) && data.reminders.length > 0) {
            onReminders(data.reminders);
            enqueueSnackbar(
              `${data.reminders.length} reminder${data.reminders.length > 1 ? "s" : ""} need your attention`,
              { variant: "warning", autoHideDuration: 8000 }
            );
          }
          return;
        }

        // Kitchen tokens only refresh lists: no card highlight, toast or sound.
        if (data.type === "kitchen_token") {
          queryClient.invalidateQueries({ queryKey: [QK.kitchenTokens] });
          queryClient.invalidateQueries({ queryKey: [QK.orders] });
          queryClient.invalidateQueries({ queryKey: [QK.tables] });
          return;
        }

        // Refetch orders list so the updated card appears immediately
        queryClient.invalidateQueries({ queryKey: [QK.orders] });

        addNotification(data);

        // Sound + toast
        if (data.type === "new_order") {
          playNewOrderSound();
          const where = data.tableNo ? `Table ${data.tableNo}` : data.orderType;
          enqueueSnackbar(
            `New order from ${data.customerName || "customer"} · ${where} · ₹${data.totalAmount ?? ""}`,
            { variant: "info", autoHideDuration: 6000 }
          );
        } else if (data.type === "items_added") {
          const where = data.tableNo ? `Table ${data.tableNo}` : "";
          enqueueSnackbar(
            `${data.customerName || "Customer"} added ${data.newItemsCount} more item(s)${where ? ` · ${where}` : ""}`,
            { variant: "info", autoHideDuration: 6000 }
          );
        }
      } catch { /* ignore parse errors */ }
    };

    es.onerror = () => {
      // Let the browser auto-reconnect (EventSource does this by default);
      // only close if readyState is CLOSED to avoid duplicate listeners.
      if (es.readyState === EventSource.CLOSED) es.close();
    };

    // A left page can stay in memory with its connection open; over HTTP/1.1 six of those block every request.
    // If the browser brings such a page back, reload it: its lists are stale and its stream is closed.
    const onHide = () => es.close();
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);

    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      es.close();
    };
  }, [enabled, queryClient, addNotification, onReminders]);
}
