// Pure rules for one Round: no db, no clock of its own.
export interface RoundLineInput { dishId?: string; variantSize?: string; name?: string; price?: number; quantity: number }
export interface RoundDish { _id: string; name: string; category: string; isAvailable: boolean;
  variants: { size: string; price: number; markedPrice?: number }[] }
export interface PricedItem { id: string; name: string; variantSize?: string; pricePerQuantity: number;
  markedPricePerQuantity?: number; quantity: number; price: number; batch: number; roundKey: string }
export interface KitchenItem { name: string; variantSize?: string; quantity: number }
export class RoundError extends Error {}

const MAX_LINES = 60;
const MAX_QUANTITY = 200;
const MAX_NAME = 80;
const MAX_CUSTOM_PRICE = 100000;
// Gutka, cigarettes, disposables: billed, but nothing for the kitchen to cook.
const NOT_COOKED_CATEGORY = "other";

export function buildRound(lines: RoundLineInput[], dishes: Map<string, RoundDish>, roundKey: string):
  { items: PricedItem[]; kitchenItems: KitchenItem[]; total: number } {
  if (!Array.isArray(lines) || lines.length === 0) throw new RoundError("Add at least one dish.");
  if (lines.length > MAX_LINES) throw new RoundError(`Too many dishes at once (limit ${MAX_LINES}).`);

  const items: PricedItem[] = [];
  const byDishVariant = new Map<string, PricedItem>();
  const notCooked = new Set<PricedItem>();

  lines.forEach((line, index) => {
    if (!line || typeof line !== "object") throw new RoundError("One of the dishes could not be read.");
    const { quantity } = line;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new RoundError(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }

    if (!line.dishId) {
      const name = typeof line.name === "string" ? line.name.trim() : "";
      if (!name || name.length > MAX_NAME) {
        throw new RoundError(`Custom item needs a name of up to ${MAX_NAME} letters.`);
      }
      const price = line.price;
      if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > MAX_CUSTOM_PRICE) {
        throw new RoundError(`Enter a valid price for ${name}.`);
      }
      items.push({ id: `custom-${roundKey}-${index}`, name, pricePerQuantity: price,
        quantity, price: price * quantity, batch: 1, roundKey });
      return;
    }

    const dish = dishes.get(line.dishId);
    if (!dish) throw new RoundError("A dish is no longer on the menu. Refresh and try again.");
    if (!dish.isAvailable) throw new RoundError(`${dish.name} is not available right now.`);
    const variant = dish.variants.find(v => v.size === line.variantSize);
    if (!variant) throw new RoundError(`Pick a valid size for ${dish.name}.`);

    const key = `${dish._id}_${variant.size}`;
    const existing = byDishVariant.get(key);
    if (existing) {
      existing.quantity += quantity;
      existing.price = existing.pricePerQuantity * existing.quantity;
      return;
    }

    const unit = Number(variant.price);
    const marked = Number(variant.markedPrice);
    const item: PricedItem = { id: dish._id, name: dish.name, variantSize: variant.size,
      pricePerQuantity: unit, ...(marked > unit && { markedPricePerQuantity: marked }),
      quantity, price: unit * quantity, batch: 1, roundKey };
    byDishVariant.set(key, item);
    items.push(item);
    if (dish.category.toLowerCase() === NOT_COOKED_CATEGORY) notCooked.add(item);
  });

  const kitchenItems = items
    .filter(item => !notCooked.has(item))
    .map(({ name, variantSize, quantity }) => ({ name, ...(variantSize !== undefined && { variantSize }), quantity }));
  const total = items.reduce((sum, item) => sum + item.price, 0);
  return { items, kitchenItems, total };
}

export function istDayKey(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}
