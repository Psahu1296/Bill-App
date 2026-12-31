import type { Order } from "../types";

/** What this screen is showing; the server refuses the change if the order moved on meanwhile. */
export const seen = (order: Order) => ({ total: order.bills.totalWithTax, amountPaid: order.amountPaid || 0 });

export const lastBatch = (items: { batch?: number }[]) => items.reduce((max, i) => Math.max(max, i.batch ?? 1), 1);

export const errorMessage = (error: unknown, fallback: string): string =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

/** The server refused because the order moved on since it was loaded. */
export const isStaleOrder = (error: unknown) => (error as { response?: { status?: number } })?.response?.status === 409;
