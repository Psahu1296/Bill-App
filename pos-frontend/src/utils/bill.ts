import type { CartItem, Order, OrderBills } from "../types";

const ROUND_STEP = 10;

/** What the bill holds beyond its dishes: the delivery fee of an online order. */
export const extraCharge = (order: { bills: Pick<OrderBills, "total">; items: Pick<CartItem, "price">[] }) =>
  Math.max(0, order.bills.total - Math.floor(order.items.reduce((sum, item) => sum + item.price, 0)));

export const extraChargeLabel = (order: Pick<Order, "orderType">) => (order.orderType === "delivery" ? "Delivery fee" : "Other charges");

/** The bill of an edited order: the discount comes off the dishes first, the extra charge is added, then the rounding. */
export function billOf(subtotal: number, discount: number, roundToTen: boolean, extra = 0): OrderBills {
  const afterDiscount = Math.max(0, subtotal - discount) + extra;
  const rounded = roundToTen ? Math.round(afterDiscount / ROUND_STEP) * ROUND_STEP : afterDiscount;
  const roundOff = rounded - afterDiscount;
  return {
    total: Math.floor(subtotal) + extra,
    ...(discount > 0 && { discount }),
    ...(roundToTen && roundOff !== 0 && { roundOff }),
    totalWithTax: Math.round(rounded),
  };
}
