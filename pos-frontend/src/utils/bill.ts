import type { OrderBills } from "../types";

const ROUND_STEP = 10;

/** The bill of an edited order: the discount comes off first, then the rounding. */
export function billOf(subtotal: number, discount: number, roundToTen: boolean): OrderBills {
  const afterDiscount = Math.max(0, subtotal - discount);
  const rounded = roundToTen ? Math.round(afterDiscount / ROUND_STEP) * ROUND_STEP : afterDiscount;
  const roundOff = rounded - afterDiscount;
  return {
    total: Math.floor(subtotal),
    ...(discount > 0 && { discount }),
    ...(roundToTen && roundOff !== 0 && { roundOff }),
    totalWithTax: Math.round(rounded),
  };
}
