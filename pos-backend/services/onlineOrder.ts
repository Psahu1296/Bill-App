// What an online order costs, worked out from our own menu and delivery areas.
import { randomUUID } from "node:crypto";
import * as DishRepo from "../repositories/dishRepo";
import * as OnlineConfigRepo from "../repositories/onlineConfigRepo";
import { buildRound, PricedItem, RoundDish, RoundError, RoundLineInput } from "./roundRules";

const DISH_ID = /^[a-f0-9]{24}$/i;

export async function priceOnlineItems(items: unknown[], existingRound?: string):
  Promise<{ items: PricedItem[]; total: number }> {
  const lines: RoundLineInput[] = items.map(raw => {
    const item = (raw ?? {}) as Record<string, unknown>;
    // Without this, a line with no dish id would be a custom item at the caller's price.
    if (typeof item.id !== "string" || !DISH_ID.test(item.id)) {
      throw new RoundError("A dish is no longer on the menu. Refresh and try again.");
    }
    return { dishId: item.id, variantSize: item.variantSize as string, quantity: item.quantity as number };
  });

  const found = await DishRepo.findByIds(lines.map(l => l.dishId!));
  const offline = found.find(d => !d.isOnlineAvailable);
  if (offline) throw new RoundError(`${offline.name} is not available right now.`);
  const dishes = new Map<string, RoundDish>(found.map(d => [d._id, d as unknown as RoundDish]));

  const { items: priced, total } = buildRound(lines, dishes, existingRound ?? `online-${randomUUID()}`);
  return { items: priced, total };
}

export async function deliveryFee(address: string, itemsTotal: number): Promise<number> {
  const area = (await OnlineConfigRepo.getActiveAreas())
    .filter(a => address === a.name || address.startsWith(`${a.name}, `))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (!area) throw new RoundError("Pick a delivery area.");
  return area.minOrderAmount > 0 && itemsTotal >= area.minOrderAmount ? 0 : area.deliveryFee;
}

export const billFor = (itemsTotal: number, fee = 0) =>
  ({ subtotal: itemsTotal, total: itemsTotal + fee, totalWithTax: itemsTotal + fee });
