export const WALK_IN_PHONE = "0000000000";
const CLOSED = ["Completed", "Cancelled"];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

export const isOpen = (order: Doc) => !CLOSED.includes(order.orderStatus);
export const totalOf = (order: Doc): number => Number(order.bills?.totalWithTax ?? order.bills?.total) || 0;
export const lastBatch = (items: Doc[] = []): number => items.reduce((max, i) => Math.max(max, Number(i.batch) || 1), 1);

/** Delivery is not a ledger type: the driver collects cash at the door. */
export const isLedgerOrderType = (t: string | undefined) => (t ?? "dine-in") === "dine-in" || t === "takeaway";

/** The part of amountPaid that came from a payment on the customer's dues; the ledger holds that money. */
export const paidFromDuesOf = (order: Doc): number => Number(order.paidFromDues) || 0;
/** Money taken on the order itself. */
export const paidDirectly = (order: Doc): number => (Number(order.amountPaid) || 0) - paidFromDuesOf(order);

/** What this order should add to its customer's dues right now. */
export function debtOf(order: Doc): number {
  if (order.orderStatus === "Cancelled" || !isLedgerOrderType(order.orderType)) return 0;
  // All walk-ins share one ledger; an open table is not a debt yet.
  if (order.customerDetails?.phone === WALK_IN_PHONE && isOpen(order)) return 0;
  return Math.max(0, totalOf(order) - paidDirectly(order));
}

export interface Expected { total?: number; amountPaid?: number; batch?: number }

/** Why a request made from an old screen must be refused, or null. Apps that send no `expected` skip the check. */
export function staleReason(order: Doc, expected?: Expected): string | null {
  if (!expected || typeof expected !== "object") return null;
  const differs = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) > 0.01;
  if (expected.batch !== undefined && lastBatch(order.items) > expected.batch) {
    return "More dishes were added to this order. Open it again to see them.";
  }
  if (differs(expected.amountPaid, order.amountPaid ?? 0)) {
    return `₹${order.amountPaid ?? 0} is already paid on this order. Check it again.`;
  }
  if (differs(expected.total, totalOf(order))) return `The bill is now ₹${totalOf(order)}. Check it again.`;
  return null;
}

/** Money fields after an update. The server decides paid/pending from the amounts, not the client. */
export function settle(order: Doc, updates: Doc) {
  const wasPaid = Number(order.amountPaid) || 0;
  const total = totalOf({ bills: updates.bills ?? order.bills });
  const completing = updates.orderStatus === "Completed" && order.orderStatus !== "Completed";
  let amountPaid = wasPaid;
  if (updates.amountPaid !== undefined) amountPaid = updates.amountPaid;
  else if (updates.paymentStatus === "Paid" && order.paymentStatus !== "Paid") amountPaid = Math.max(wasPaid, total);
  else if (updates.paymentStatus === "Refunded") amountPaid = 0; // a part payment is given back too
  else if (updates.paymentStatus === "Pending" && order.paymentStatus === "Paid") amountPaid = 0;
  if (completing && !isLedgerOrderType(order.orderType)) amountPaid = Math.max(amountPaid, total); // cash at the door

  // Dues money never covers more than the bill: if the bill drops, the rest goes back to the customer's dues.
  const wasFromDues = paidFromDuesOf(order);
  const direct = Math.max(0, amountPaid - wasFromDues);
  const paidFromDues = Math.min(wasFromDues, amountPaid, Math.max(0, total - direct));
  if (wasFromDues > 0) amountPaid = direct + paidFromDues;

  const balanceDueOnOrder = Math.max(0, total - amountPaid);
  const refunded = updates.paymentStatus === "Refunded" ||
    (order.paymentStatus === "Refunded" && updates.amountPaid === undefined && updates.paymentStatus === undefined);
  const paymentStatus = refunded ? "Refunded" : balanceDueOnOrder > 0.01 ? "Pending" : "Paid";
  return {
    amountPaid, balanceDueOnOrder, paymentStatus, paidDelta: amountPaid - wasPaid,
    ...(wasFromDues > 0 && { paidFromDues }),
  };
}

/** Dishes new to the order get the next batch number; known ones keep theirs. */
export function withBatches(existing: Doc[] = [], items: Doc[]): Doc[] {
  const key = (i: Doc) => `${i.id}_${i.variantSize ?? ""}`;
  const known = new Map(existing.map(i => [key(i), Number(i.batch) || 1]));
  const next = lastBatch(existing) + 1;
  return items.map(i => ({ ...i, batch: i.batch ?? known.get(key(i)) ?? next }));
}
