import type { Dish, DishVariant } from "../types";
import { aliasQueries } from "./dishAliases";

export interface QuickEntry { quantity: number; size: string | null; text: string }

const SIZE_WORDS: Record<string, string> = { half: "Half", h: "Half", full: "Full", f: "Full" };
const MAX_QUANTITY = 200;
const WHOLE_NUMBER = /^\d+$/;

export function parseQuickEntry(raw: string): QuickEntry {
  const words = raw.trim().split(/\s+/).filter(Boolean);

  let quantity = 1;
  const at = [0, words.length - 1].find((i) => WHOLE_NUMBER.test(words[i] ?? ""));
  if (at !== undefined) {
    quantity = Math.min(MAX_QUANTITY, Math.max(1, Number(words[at])));
    words.splice(at, 1);
  }

  let size: string | null = null;
  const sizeAt = words.findIndex((w) => Object.prototype.hasOwnProperty.call(SIZE_WORDS, w.toLowerCase()));
  if (sizeAt !== -1 && words.length > 1) {
    size = SIZE_WORDS[words[sizeAt].toLowerCase()];
    words.splice(sizeAt, 1);
  }

  return { quantity, size, text: words.join(" ") };
}

const toWords = (value: string) => value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function searchDishes(dishes: Dish[], text: string): Dish[] {
  const wanted = toWords(text);
  if (wanted.length === 0) return [];
  const start = text.trim().toLowerCase();
  const startsWithText = (dish: Dish) => Number(dish.name.toLowerCase().startsWith(start));
  const byRank = (a: Dish, b: Dish) =>
    startsWithText(b) - startsWithText(a) ||
    (b.numberOfOrders ?? 0) - (a.numberOfOrders ?? 0) ||
    a.name.localeCompare(b.name);
  const matches = (dish: Dish, words: string[]) => {
    const nameWords = toWords(dish.name);
    return words.every((w) => nameWords.some((n) => n.startsWith(w)));
  };

  const available = dishes.filter((dish) => dish.isAvailable);
  const direct = available.filter((dish) => matches(dish, wanted));
  const others = aliasQueries(wanted);
  const byAlias = available.filter((dish) => !direct.includes(dish) && others.some((words) => matches(dish, words)));

  return [...direct.sort(byRank), ...byAlias.sort(byRank)];
}

export function pickVariant(dish: Dish, size: string | null): DishVariant | undefined {
  const bySize = (wanted: string) => dish.variants.find((v) => v.size.toLowerCase() === wanted.toLowerCase());
  if (size) return bySize(size);
  if (dish.variants.length === 1) return dish.variants[0];
  return bySize("Full") ?? bySize("Regular") ?? dish.variants[0];
}
