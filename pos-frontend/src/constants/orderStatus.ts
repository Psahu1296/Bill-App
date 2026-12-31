import type { OrderStatus } from "../types";

type Tone = "warning" | "accent" | "success" | "muted" | "danger";

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  Pending: { label: "New", tone: "warning" },
  Cooking: { label: "Cooking", tone: "accent" },
  "In Progress": { label: "Cooking", tone: "accent" },
  Ready: { label: "Ready", tone: "success" },
  Completed: { label: "Done", tone: "muted" },
  Cancelled: { label: "Cancelled", tone: "danger" },
};

export const isOpenStatus = (status: OrderStatus) => status !== "Completed" && status !== "Cancelled";

export const ORDER_TABS = [
  { id: "open", label: "Open", match: isOpenStatus },
  { id: "new", label: "New", match: (s: OrderStatus) => s === "Pending" },
  { id: "cooking", label: "Cooking", match: (s: OrderStatus) => s === "Cooking" || s === "In Progress" },
  { id: "ready", label: "Ready", match: (s: OrderStatus) => s === "Ready" },
  { id: "done", label: "Done", match: (s: OrderStatus) => s === "Completed" },
  { id: "all", label: "All", match: () => true },
] as const satisfies readonly { id: string; label: string; match: (status: OrderStatus) => boolean }[];

export type OrderTabId = (typeof ORDER_TABS)[number]["id"];

/** The one common step from each status, shown on the row itself. */
export const NEXT_STEP: Partial<Record<OrderStatus, { label: string; next: OrderStatus }>> = {
  Pending: { label: "Accept", next: "Cooking" },
  Cooking: { label: "Ready", next: "Ready" },
  "In Progress": { label: "Ready", next: "Ready" },
  Ready: { label: "Done", next: "Completed" },
};
