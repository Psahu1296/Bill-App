import type { DishVariant } from "../types";

/** The variants with one price changed. The server replaces the whole list, so all of them go back. */
export function withPrice(
  variants: DishVariant[],
  size: string,
  price: number,
): { variants: DishVariant[] } | { error: string } {
  if (!Number.isFinite(price) || price < 0) return { error: "Enter a price of 0 or more" };
  const target = variants.find((v) => v.size === size);
  if (!target) return { error: "That size is no longer on this dish" };
  if (target.markedPrice != null && price >= target.markedPrice) {
    return { error: "Offer price must stay below the old price" };
  }
  return { variants: variants.map((v) => (v.size === size ? { ...v, price } : { ...v })) };
}
