// Every rupee taken at the counter, as it is taken. Cash counts are checked against this.
import { MoneyEntry } from "../models";
import { paidDirectly } from "./orderMoney";

export type Method = "cash" | "online";
export type Source = "order" | "tea" | "dues";
const MARGIN = 0.01;
const money = (n: number) => Math.round(n * 100) / 100;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

interface Ref { source: Source; refId: string; label: string; by: string; forDate?: Date | string }

/** Everything that is not cash goes to the bank. Nothing said means cash. */
export const methodOf = (name: unknown): Method =>
  !name || /^cash$/i.test(String(name).trim()) ? "cash" : "online";

/** Apps before 3.10 name the method only at the end of the note: "UPI", or "for May (UPI)". */
export const methodInNote = (note: unknown): string | undefined =>
  /(?:^|\()(Cash|UPI|Card|Other)\)?$/i.exec(String(note ?? "").trim())?.[1];

/** The sale is already saved, so a failure here must not make staff enter it again. */
async function safely(what: string, task: () => Promise<unknown>): Promise<void> {
  try { await task(); } catch (e) { console.error(`[MONEY LOG] ${what} was not logged:`, e); }
}

const add = (ref: Ref, kind: string, method: Method, amount: number) =>
  MoneyEntry.create({ ...ref, forDate: new Date(ref.forDate ?? Date.now()), kind, method, amount: money(amount) });

/** What is logged for this reference and not counted yet, per method. */
async function uncounted(refId: string, kinds?: string[]): Promise<Record<Method, number>> {
  const entries = await MoneyEntry.find({ refId, countId: null, ...(kinds && { kind: { $in: kinds } }) }).lean() as Doc[];
  const sum = { cash: 0, online: 0 };
  for (const e of entries) sum[e.method as Method] += e.amount;
  return sum;
}

/** Only money that has not been counted yet can be taken back: the drawer already showed the rest. */
async function takeBack(ref: Ref, amount: number, first: Method): Promise<void> {
  const open = await uncounted(ref.refId);
  let left = amount;
  for (const method of [first, first === "cash" ? "online" : "cash"] as Method[]) {
    const part = money(Math.min(left, open[method]));
    if (part < MARGIN) continue;
    await add(ref, "taken_back", method, -part);
    left = money(left - part);
  }
}

export const logReceived = (ref: Ref, amount: number, method: Method) => safely(ref.label, async () => {
  if (amount >= MARGIN) await add(ref, "received", method, amount);
});

export const logTakenBack = (ref: Ref, amount: number, method: Method) => safely(ref.label, async () => {
  if (amount >= MARGIN) await takeBack(ref, amount, method);
});

const isCancelled = (order: Doc | null) => order?.orderStatus === "Cancelled";
const receivedOn = (order: Doc | null) => (!order || isCancelled(order) ? 0 : paidDirectly(order));

/** Logs what a change to an order did to the money taken on it. No `before`: new. No `after`: deleted. */
export const logOrderMoney = (before: Doc | null, after: Doc | null, by: string) => {
  const order = (after ?? before)!;
  const refId = String(order._id);
  const ref: Ref = {
    source: "order", refId, by, forDate: order.orderDate,
    label: `Order #${refId.slice(-6)}, ${order.customerDetails?.name ?? "walk-in"}`,
  };
  return safely(ref.label, async () => {
    const method = methodOf(order.paymentMethod);
    const change = money(receivedOn(after) - receivedOn(before));

    if (isCancelled(before) && after && !isCancelled(after)) {
      // Reopened: put back what the cancelling took out, and add only what was paid just now.
      const paidNow = Math.max(0, money(paidDirectly(after) - paidDirectly(before!)));
      const out = await uncounted(refId, ["taken_back"]);
      for (const m of ["cash", "online"] as Method[]) if (out[m] < 0) await add(ref, "received", m, -out[m]);
      if (paidNow >= MARGIN) await add(ref, "received", method, paidNow);
      return;
    }
    if (change >= MARGIN) { await add(ref, "received", method, change); return; }
    if (change <= -MARGIN) { await takeBack(ref, -change, method); return; }

    // Same amount, but it turns out it was paid the other way.
    if (before && after && receivedOn(after) > 0 && methodOf(before.paymentMethod) !== method) {
      const other: Method = method === "cash" ? "online" : "cash";
      const moved = money((await uncounted(refId))[other]);
      if (moved < MARGIN) return;
      await add(ref, "switched", other, -moved);
      await add(ref, "switched", method, moved);
    }
  });
};

/** What a tea entry brought in by itself. One that came from an order is paid with the order. */
export const teaReceived = (entry: Doc): number =>
  entry.consumerType !== "customer" || (entry.orderId && entry.amountPaid == null)
    ? 0
    : Number(entry.amountPaid ?? entry.quantity * entry.pricePerUnit) || 0;

export const teaRef = (entry: Doc, by: string): Ref => ({
  source: "tea", refId: String(entry._id), by, forDate: entry.timestamp,
  label: `${entry.quantity} × ${entry.itemName ?? entry.type}, ${entry.consumerName}`,
});
