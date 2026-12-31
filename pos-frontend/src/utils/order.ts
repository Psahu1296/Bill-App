import type { CartItem, Order } from "../types";

export const WALK_IN_PHONE = "0000000000";
export const PAID_MARGIN = 0.01;

const PLAIN_VARIANTS = ["Regular", "Default"];
const NOTE_STEPS = [50, 100, 500];
const ZONE = "Asia/Kolkata";
const MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: ZONE });
const DATE_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE });
const CLOCK = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ZONE });

const FULL_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: ZONE });

/** "5 Mar 2026", or a dash when there is no date. */
export const dateLabel = (iso: string | null | undefined) => (iso ? FULL_DATE.format(new Date(iso)) : "–");

export const balanceOf = (order: Pick<Order, "bills" | "amountPaid">) =>
  Math.max(0, order.bills.totalWithTax - (order.amountPaid || 0));

export const isPaid = (order: Pick<Order, "bills" | "amountPaid">) => balanceOf(order) <= PAID_MARGIN;

const isCancelled = (order: Pick<Order, "orderStatus">) => order.orderStatus === "Cancelled";

/** Orders that count in a day's figures. */
export const notCancelled = <T extends Pick<Order, "orderStatus">>(orders: T[]) => orders.filter((o) => !isCancelled(o));

/** A day's orders plus those still open from before midnight, each once. */
export const withOpen = <T extends Pick<Order, "_id">>(dayOrders: T[], openOrders: T[]) =>
  Array.from(new Map([...dayOrders, ...openOrders].map((o) => [o._id, o])).values());

/** What customers still owe; nobody owes for a cancelled order. */
export const totalDue = (orders: Pick<Order, "bills" | "amountPaid" | "orderStatus">[]) =>
  notCancelled(orders).reduce((sum, o) => sum + balanceOf(o), 0);

export const isWalkIn = (order: Pick<Order, "customerDetails">) => order.customerDetails?.phone === WALK_IN_PHONE;

/** Some money taken, some still to come. */
export const isPartPaid = (order: Pick<Order, "bills" | "amountPaid">) => order.amountPaid > 0 && !isPaid(order);

export const isDelivery = (order: Pick<Order, "orderType">) => order.orderType === "delivery";

/** A table guests sit at. The parcel counter is a virtual table with tableNo 0. */
export const hasRealTable = (order: Pick<Order, "table">) => Number(order.table?.tableNo) > 0;

export const placeOf = (order: Pick<Order, "orderType" | "table">) => {
  if (isDelivery(order)) return "Delivery";
  return hasRealTable(order) ? `Table ${order.table!.tableNo}` : "Parcel";
};

/** The variant worth naming: "Regular" is the only size a dish like Roti has. */
export const variantLabel = (variantSize?: string) =>
  variantSize && !PLAIN_VARIANTS.includes(variantSize) ? variantSize : "";

/** One "2 × Roti" per dish and size, with rounds added together. */
export const itemLines = (items: Pick<CartItem, "name" | "variantSize" | "quantity">[]) => {
  const merged = new Map<string, number>();
  items.forEach(({ name, variantSize, quantity }) => {
    const variant = variantLabel(variantSize);
    const label = variant ? `${name} (${variant})` : name;
    merged.set(label, (merged.get(label) ?? 0) + quantity);
  });
  return Array.from(merged, ([label, quantity]) => `${quantity} × ${label}`);
};

export const itemsLabel = (items: Pick<CartItem, "name" | "variantSize" | "quantity">[]) =>
  itemLines(items).join(", ");

export const roundsOf = <Item extends { batch?: number }>(items: Item[]): [number, Item[]][] => {
  const rounds = new Map<number, Item[]>();
  items.forEach((item) => {
    const batch = item.batch ?? 1;
    rounds.set(batch, [...(rounds.get(batch) ?? []), item]);
  });
  return Array.from(rounds).sort(([a], [b]) => a - b);
};

export const agoLabel = (iso: string, now = Date.now()) => {
  const then = new Date(iso).getTime();
  const minutes = Math.floor((now - then) / MINUTE);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= MINUTES_PER_DAY) return DAY.format(then);
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
};

/** "10:35 pm", with the day in front when it is not today. */
export const clockLabel = (iso: string, now = Date.now()) => {
  const then = new Date(iso);
  const time = CLOCK.format(then);
  return DATE_KEY.format(then) === DATE_KEY.format(now) ? time : `${DAY.format(then)}, ${time}`;
};

/** The notes a customer is likely to hand over for this amount. */
export const quickAmounts = (due: number) =>
  Array.from(new Set(NOTE_STEPS.map((step) => (Math.floor(due / step) + 1) * step)));

/** What staff must check on an online order before trusting "Paid". */
export const paymentWarnings = (order: Pick<Order, "paymentData">): string[] => {
  const { state, checkBill } = order.paymentData ?? {};
  return [
    state === "UNCONFIRMED" && "Online payment not confirmed",
    state === "FAILED" && "Online payment failed",
    checkBill && "Check the bill",
  ].filter((label): label is string => Boolean(label));
};

const counterRank = (order: Pick<Order, "orderStatus">) => {
  if (order.orderStatus === "Pending") return 0;
  return order.orderStatus === "Completed" || order.orderStatus === "Cancelled" ? 2 : 1;
};

/** New orders first, then the longest waiting; finished ones last, newest on top. */
export const byUrgency = (a: Pick<Order, "orderStatus" | "orderDate">, b: Pick<Order, "orderStatus" | "orderDate">) => {
  const rank = counterRank(a);
  if (rank !== counterRank(b)) return rank - counterRank(b);
  const age = new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
  return rank === 2 ? -age : age;
};

/** Food waiting to be carried out comes first, then the longest waiting. */
export const sortOpen = <T extends Pick<Order, "orderStatus" | "orderDate">>(orders: T[]): T[] =>
  [...orders].sort(
    (a, b) =>
      Number(b.orderStatus === "Ready") - Number(a.orderStatus === "Ready") ||
      new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime(),
  );
