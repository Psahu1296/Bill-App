import type { CartItem, Dish, DishVariant, Order } from "../types";
import { billOf, extraCharge } from "./bill";
import { lastBatch, seen } from "./orderGuard";

/** A saved order as it is being changed. `saved` is what the server's refusal is checked against. */
export interface Draft {
  saved: Order | null;
  lines: CartItem[];
  discount: number;
  roundToTen: boolean;
}

export type DraftAction =
  | { type: "load"; order: Order }
  | { type: "add"; dish: Dish; variant: DishVariant; qty: number }
  | { type: "addCustom"; id: string; name: string; price: number }
  | { type: "setQuantity"; index: number; quantity: number }
  | { type: "discount"; value: number }
  | { type: "roundToTen"; value: boolean };

export const EMPTY_DRAFT: Draft = { saved: null, lines: [], discount: 0, roundToTen: false };

// One dish can sit on several lines (Half and Full, or two rounds), so `id` alone does not name a line.
export const cartLineKey = (item: Pick<CartItem, "id" | "variantSize" | "batch">): string =>
  `${item.id}|${item.variantSize ?? ""}|${item.batch ?? ""}`;

// Orders saved by the old Menu screen carry "<dishId>_<size>" as the id.
const isDish = (line: CartItem, dishId: string, size: string) =>
  (line.id === dishId || line.id === `${dishId}_${size}`) && (line.variantSize ?? "") === size;

const withQuantity = (line: CartItem, quantity: number): CartItem =>
  ({ ...line, quantity, price: quantity * line.pricePerQuantity });

export const subtotalOf = (lines: CartItem[]) => lines.reduce((sum, line) => sum + line.price, 0);

export const countOf = (lines: CartItem[], dishId: string, size: string) =>
  lines.reduce((sum, line) => sum + (isDish(line, dishId, size) ? line.quantity : 0), 0);

export function editReducer(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case "load":
      return {
        saved: action.order,
        lines: action.order.items,
        discount: action.order.bills.discount ?? 0,
        roundToTen: Boolean(action.order.bills.roundOff),
      };
    case "add": {
      const { dish, variant, qty } = action;
      const last = draft.lines.map((line) => isDish(line, dish._id, variant.size)).lastIndexOf(true);
      if (last !== -1) {
        return { ...draft, lines: draft.lines.map((line, i) => (i === last ? withQuantity(line, line.quantity + qty) : line)) };
      }
      // No batch: the server gives a new line one. The plain dish id is what stock and popularity look up.
      const line: CartItem = {
        id: dish._id,
        name: dish.name,
        variantSize: variant.size,
        pricePerQuantity: variant.price,
        ...(variant.markedPrice != null && variant.markedPrice > variant.price && { markedPricePerQuantity: variant.markedPrice }),
        quantity: qty,
        price: variant.price * qty,
      };
      return { ...draft, lines: [...draft.lines, line] };
    }
    case "addCustom": {
      const { id, name, price } = action;
      return { ...draft, lines: [...draft.lines, { id, name, pricePerQuantity: price, quantity: 1, price }] };
    }
    case "setQuantity": {
      const { index, quantity } = action;
      return {
        ...draft,
        lines: quantity <= 0
          ? draft.lines.filter((_, i) => i !== index)
          : draft.lines.map((line, i) => (i === index ? withQuantity(line, quantity) : line)),
      };
    }
    case "discount": {
      const value = Math.max(0, Math.min(action.value || 0, subtotalOf(draft.lines)));
      return { ...draft, discount: value };
    }
    case "roundToTen":
      return { ...draft, roundToTen: action.value };
  }
}

const lineSignature = (lines: CartItem[]) => lines.map((line) => `${cartLineKey(line)}x${line.quantity}`).join(",");

export const isDirty = ({ saved, lines, discount, roundToTen }: Draft) =>
  saved !== null && (
    lineSignature(lines) !== lineSignature(saved.items) ||
    discount !== (saved.bills.discount ?? 0) ||
    roundToTen !== Boolean(saved.bills.roundOff)
  );

/** How many of each dish and size, whichever round they came in. */
const dishCounts = (lines: CartItem[]) => {
  const counts = new Map<string, number>();
  lines.forEach(({ id, variantSize, quantity }) => {
    const key = `${id}|${variantSize ?? ""}`;
    counts.set(key, (counts.get(key) ?? 0) + quantity);
  });
  return counts;
};

/** What the kitchen was never told: any change in dishes, and whether something was added. */
export function dishChanges({ saved, lines }: Draft) {
  const before = dishCounts(saved?.items ?? []);
  const after = dishCounts(lines);
  const added = [...after].some(([key, quantity]) => quantity > (before.get(key) ?? 0));
  const removed = [...before].some(([key, quantity]) => quantity > (after.get(key) ?? 0));
  return { added, changed: added || removed };
}

export const billOfDraft = ({ saved, lines, discount, roundToTen }: Draft) =>
  billOf(subtotalOf(lines), discount, roundToTen, saved ? extraCharge(saved) : 0);

/** The edit of a saved order, refused by the server if the order moved on since it loaded. */
export const buildOrderEdit = (saved: Order, draft: Draft) => ({
  items: draft.lines,
  bills: billOfDraft({ ...draft, saved }),
  expected: { ...seen(saved), batch: lastBatch(saved.items) },
});

/** A paid or cancelled order is closed to changes. */
export const lockReason = (order: Pick<Order, "orderStatus" | "paymentStatus">) => {
  if (order.orderStatus === "Cancelled") return "This order was cancelled, so its dishes cannot be changed.";
  return order.paymentStatus === "Paid" ? "This order is paid, so its dishes cannot be changed." : null;
};

/** Where the old `/menu` address leads now; the rest of its query is kept. */
export function menuRoute(query: URLSearchParams) {
  const rest = new URLSearchParams(query);
  const orderId = rest.get("orderId");
  rest.delete("orderId");
  const path = orderId ? `/orders/${encodeURIComponent(orderId)}/edit` : "/quick-order";
  return rest.size ? `${path}?${rest}` : path;
}

/** Where the old `/order-summary` address leads now. */
export function orderSummaryRoute(query: URLSearchParams) {
  const orderId = query.get("orderId");
  return orderId ? `/orders?order=${encodeURIComponent(orderId)}` : "/orders";
}
