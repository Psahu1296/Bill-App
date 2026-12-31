import type { InventoryItem } from "../../types";

export const LOW_DAYS = 3;
export const PLAN_DAYS = 7;

export const isLow = (item: Pick<InventoryItem, "prediction">) =>
  item.prediction.daysRemaining !== null && item.prediction.daysRemaining <= LOW_DAYS;

/** Sorts the soonest to run out first, unknown last. */
export const daysLeftOrder = (item: Pick<InventoryItem, "prediction">) => item.prediction.daysRemaining ?? Number.MAX_SAFE_INTEGER;

/** How much to buy to last this many days; null when there is nothing to work it out from. */
export const restockQty = (
  item: Pick<InventoryItem, "trackingMode" | "consumptionRate" | "dailyUnitRate" | "prediction">,
  days: number,
): string | null => {
  if (item.trackingMode === "time-linked" || !item.consumptionRate || item.dailyUnitRate <= 0) return null;
  if (days === 7 && item.prediction.restockFor7Days !== null)
    return item.prediction.restockFor7Days.toFixed(2);
  if (days === 14 && item.prediction.restockFor14Days !== null)
    return item.prediction.restockFor14Days.toFixed(2);
  return (item.dailyUnitRate * days * item.consumptionRate).toFixed(2);
};

/** Stock used per plate (or piece): grams and millilitres for kg and litres. */
export const usageLabel = (rate: number, stockUnit: string): string => {
  if (stockUnit === "kg") return `${(rate * 1000).toFixed(0)}g`;
  if (stockUnit === "ltr") return `${(rate * 1000).toFixed(0)}ml`;
  return `${rate.toFixed(3)} ${stockUnit}`;
};

/** A purchase starts a new count, so this is the last amount bought, not what is left. */
export const lastBoughtLabel = (item: Pick<InventoryItem, "activeCycle" | "stockUnit">) =>
  item.activeCycle ? `${item.activeCycle.quantityKg} ${item.stockUnit}` : "None";
